import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseEntry, WeeklyPlan } from '@/types'

vi.mock('server-only', () => ({}))
const generateContent = vi.hoisted(() => vi.fn())
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent }
  },
}))
vi.mock('@/lib/server-auth', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/coachData', () => ({ readCoachData: vi.fn() }))
// Only the two database calls are faked: the real messages and Retry-After logic stay in play.
const quota = vi.hoisted(() => ({ reserveAiUsage: vi.fn(), refundAiUsage: vi.fn() }))
vi.mock('@/lib/aiUsage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/aiUsage')>()),
  ...quota,
}))

import { POST } from './route'
import { getCurrentUser } from '@/lib/server-auth'
import { readCoachData } from '@/lib/coachData'
import { refundAiUsage, reserveAiUsage } from '@/lib/aiUsage'
import { getMove } from '@/lib/moves'

const MONDAY = '2026-12-07'
const choices = { weekdays: [1, 3, 5], minutes: 30, equipment: 'bodyweight', level: 'beginner', goal: 'lose' }

function request(body: unknown) {
  return new Request('http://localhost/api/workouts/coach-plan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

let userSeq = 0
function signInAsNewUser() {
  const id = `coach-user-${++userSeq}`
  vi.mocked(getCurrentUser).mockResolvedValue({
    id,
    name: 'สมชาย ใจดี',
    email: 'somchai@example.test',
  } as Awaited<ReturnType<typeof getCurrentUser>>)
  return id
}

/** A session whose free-text name could hold anything; the Coach must not see it. */
const session: ExerciseEntry = {
  id: 'sess-1',
  date: '2026-12-05',
  activity: 'other',
  name: 'วิ่งไปซื้อข้าวมันไก่ 50 บาท',
  minutes: 30,
  kcal: 210,
  createdAt: '2026-12-05T08:00:00Z',
  moves: [{ moveId: 'bodyweight-squat', sets: 3, count: 12, restSeconds: 60 }, { moveId: 'superman', sets: 3, count: 12, restSeconds: 30 }],
  effort: 'hard',
}

const answer = {
  days: [
    { date: '2026-12-07', moves: [
      { moveId: 'knee-push-up', sets: 3, count: 12, restSeconds: 30 },
      { moveId: 'superman', sets: 3, count: 12, restSeconds: 30 },
      { moveId: 'prone-y-raise', sets: 3, count: 12, restSeconds: 30 },
      { moveId: 'not-a-move', sets: 3, count: 12, restSeconds: 30 },
    ] },
  ],
}

const COACH_LIMIT = 5
const DAY = '2026-12-04'
/** Quota units the fake database has taken per user today. */
const used = new Map<string, number>()

/** Stands in for the ai_usage row: takes a unit until the daily limit is used up. */
async function reserveInFakeDatabase(ownerId: string) {
  const count = (used.get(ownerId) ?? 0) + 1
  const resetsAt = Date.now() + 3_600_000
  if (count > COACH_LIMIT) return { reserved: false as const, limit: COACH_LIMIT, resetsAt }
  used.set(ownerId, count)
  return { reserved: true as const, day: DAY, count, limit: COACH_LIMIT, resetsAt }
}

describe('POST /api/workouts/coach-plan', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    used.clear()
    vi.mocked(reserveAiUsage).mockImplementation(reserveInFakeDatabase)
    vi.mocked(refundAiUsage).mockResolvedValue(undefined)
    process.env.GEMINI_API_KEY = 'test-key'
    signInAsNewUser()
    vi.mocked(readCoachData).mockResolvedValue({
      profile: { age: 34, weightKg: 72, goal: 'lose' },
      sessions: [session],
    })
    generateContent.mockResolvedValue({ text: JSON.stringify(answer) })
  })

  it('requires sign-in', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null)
    const response = await POST(request({ choices, startDate: MONDAY }))
    expect(response.status).toBe(401)
    expect((await response.json()).error).toMatch(/[฀-๿]/)
    expect(generateContent).not.toHaveBeenCalled()
    expect(readCoachData).not.toHaveBeenCalled()
  })

  it('rejects choices the form cannot send', async () => {
    for (const body of [
      'not json',
      {},
      { choices, startDate: '7/12/2026' },
      { choices: { ...choices, weekdays: [1] }, startDate: MONDAY },
      { choices: { ...choices, weekdays: [0, 1, 2, 3, 4, 5, 6] }, startDate: MONDAY },
      { choices: { ...choices, minutes: 120 }, startDate: MONDAY },
      { choices: { ...choices, equipment: 'barbell' }, startDate: MONDAY },
      { choices: { ...choices, goal: 'bulk' }, startDate: MONDAY },
    ]) {
      expect((await POST(request(body))).status, JSON.stringify(body)).toBe(400)
    }
    expect(generateContent).not.toHaveBeenCalled()
  })

  it('returns 503 when the Gemini key is not configured', async () => {
    delete process.env.GEMINI_API_KEY
    expect((await POST(request({ choices, startDate: MONDAY }))).status).toBe(503)
    expect(generateContent).not.toHaveBeenCalled()
  })

  it('returns a checked Coach Weekly Plan from the same Gemini model as the food-photo reader', async () => {
    const response = await POST(request({ choices, startDate: MONDAY }))
    expect(response.status).toBe(200)
    const { weekly, fallback } = (await response.json()) as { weekly: WeeklyPlan; fallback: boolean }
    expect(fallback).toBe(false)
    expect(weekly.source).toBe('coach')
    expect(weekly.startDate).toBe(MONDAY)
    expect(weekly.days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-09', '2026-12-11'])
    const monday = weekly.days[0].plan.moves.map((m) => m.moveId).filter((id) => getMove(id)?.group !== 'stretch')
    expect(monday).toEqual(['knee-push-up', 'superman', 'prone-y-raise'])
    expect(generateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: 'gemini-3.5-flash-lite',
      config: expect.objectContaining({ responseMimeType: 'application/json', responseJsonSchema: expect.any(Object) }),
    }))
    expect(readCoachData).toHaveBeenCalledWith(expect.stringMatching(/^coach-user-/), '2026-11-09')
  })

  it('sends the Coach only age, weight, goal, the choices, the Move library and recent sessions', async () => {
    await POST(request({ choices, startDate: MONDAY }))
    const payload = JSON.stringify(generateContent.mock.calls[0][0].contents)
    // Allowed data is there.
    expect(payload).toContain('bodyweight-squat')
    expect(payload).toContain('2026-12-05')
    expect(payload).toContain('hard')
    expect(payload).toContain('72')
    // No name, email, food or money.
    for (const forbidden of ['สมชาย', 'somchai', '@example', 'ข้าวมันไก่', 'บาท', 'sess-1', 'kcal']) {
      expect(payload, forbidden).not.toContain(forbidden)
    }
  })

  it('sends the Coach the Effort Ratings of recent sessions and eases off after "hard"', async () => {
    const easy: ExerciseEntry = { ...session, id: 'sess-0', date: '2026-12-01', createdAt: '2026-12-01T08:00:00Z', effort: 'easy' }
    const unrated: ExerciseEntry = { ...session, id: 'sess-2', date: '2026-12-02', createdAt: '2026-12-02T08:00:00Z', effort: undefined }
    vi.mocked(readCoachData).mockResolvedValueOnce({ profile: null, sessions: [easy, unrated, session] })
    const response = await POST(request({ choices, startDate: MONDAY }))
    const text: string = generateContent.mock.calls[0][0].contents[0].parts[0].text
    const data = JSON.parse(text.slice(text.indexOf('DATA: ') + 'DATA: '.length))
    expect(data.recentSessions.map((s: { date: string; effort?: string }) => [s.date, s.effort])).toEqual([
      ['2026-12-01', 'easy'],
      ['2026-12-02', undefined],
      ['2026-12-05', 'hard'],
    ])
    // Supermen were last done "hard" at 3×12: they come out easier, with the values they came from.
    // Moves never done in a rated session keep the Coach's numbers.
    const { weekly } = (await response.json()) as { weekly: WeeklyPlan }
    const monday = weekly.days[0].plan.moves
    expect(monday.find((m) => m.moveId === 'superman')).toMatchObject({ sets: 3, count: 10, previous: { sets: 3, count: 12 } })
    expect(monday.find((m) => m.moveId === 'knee-push-up')?.previous).toBeUndefined()
  })

  it('says so when the AI answer is broken or empty and the whole week comes from the builder', async () => {
    for (const text of ['{"days": [', '', '{}']) {
      signInAsNewUser()
      generateContent.mockResolvedValueOnce({ text })
      const response = await POST(request({ choices, startDate: MONDAY }))
      expect(response.status).toBe(200)
      const { weekly, fallback } = (await response.json()) as { weekly: WeeklyPlan; fallback: boolean }
      expect(fallback).toBe(true)
      expect(weekly.source).toBe('builder')
      expect(weekly.days).toHaveLength(3)
      for (const day of weekly.days) expect(day.plan.moves.length).toBeGreaterThan(0)
    }
  })

  it('allows 5 Coach plans a day per user', async () => {
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) statuses.push((await POST(request({ choices, startDate: MONDAY }))).status)
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
    expect(generateContent).toHaveBeenCalledTimes(5)

    const limited = await POST(request({ choices, startDate: MONDAY }))
    expect(limited.status).toBe(429)
    expect((await limited.json()).error).toMatch(/[฀-๿]/)
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0)

    signInAsNewUser()
    expect((await POST(request({ choices, startDate: MONDAY }))).status).toBe(200)
  })

  it('reserves a quota unit before Gemini and refunds it only when Gemini fails', async () => {
    const user = signInAsNewUser()

    expect((await POST(request({ choices, startDate: MONDAY }))).status).toBe(200)
    expect(reserveAiUsage).toHaveBeenCalledTimes(1)
    expect(refundAiUsage).not.toHaveBeenCalled()

    generateContent.mockRejectedValueOnce(new Error('upstream down'))
    expect((await POST(request({ choices, startDate: MONDAY }))).status).toBe(502)
    expect(refundAiUsage).toHaveBeenCalledWith(user, 'coach', DAY)
  })

  it('answers 503 with a Thai message when the quota lookup fails, without spending Gemini', async () => {
    vi.mocked(reserveAiUsage).mockRejectedValueOnce(new Error('relation "ai_usage" does not exist'))
    const response = await POST(request({ choices, startDate: MONDAY }))
    expect(response.status).toBe(503)
    const text = await response.text()
    expect(JSON.parse(text).error).toMatch(/[฀-๿]/)
    for (const leak of ['ai_usage', 'relation', 'does not exist']) expect(text).not.toContain(leak)
    expect(generateContent).not.toHaveBeenCalled()
    expect(refundAiUsage).not.toHaveBeenCalled()
  })

  it('answers failures with a generic message and no internal details', async () => {
    generateContent.mockRejectedValueOnce(new Error('network down at 10.0.0.7: API key test-key invalid'))
    const failed = await POST(request({ choices, startDate: MONDAY }))
    expect(failed.status).toBe(502)
    const text = await failed.text()
    expect(JSON.parse(text).error).toMatch(/[฀-๿]/)
    for (const secret of ['network', '10.0.0.7', 'test-key', 'Error']) expect(text).not.toContain(secret)

    vi.mocked(readCoachData).mockRejectedValueOnce(new Error('relation "user_records" does not exist'))
    const dbFailed = await POST(request({ choices, startDate: MONDAY }))
    expect(dbFailed.status).toBe(502)
    expect(await dbFailed.text()).not.toContain('user_records')
  })
})
