import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock('@/db/client', () => ({ getDatabase: () => holder.db }))

import { userRecords } from '@/db/schema'
import { readCoachData } from '@/lib/coachData'
import { createTestDb, insertUser, integrationDbUrl, type TestDb } from '@/test/pgTestDb'

const ALICE = 'user-alice'
const BOB = 'user-bob'

const record = (ownerId: string, kind: string, id: string, data: unknown, deleted = false) => ({
  ownerId,
  kind,
  id,
  data: deleted ? null : data,
  editedAt: new Date(),
  deletedAt: deleted ? new Date() : null,
})

const session = (date: string, extra: Record<string, unknown> = {}) => ({
  id: `s-${date}`,
  date,
  activity: 'weights',
  name: 'เวทที่ยิมใกล้ร้านข้าว',
  minutes: 30,
  kcal: 180,
  createdAt: `${date}T08:00:00.000Z`,
  moves: [{ moveId: 'bodyweight-squat', sets: 3, count: 12, restSeconds: 60 }],
  ...extra,
})

describe.skipIf(!integrationDbUrl())('readCoachData', () => {
  let t: TestDb | undefined

  beforeAll(() => {
    process.env.DATABASE_URL = integrationDbUrl()
  })

  beforeEach(async () => {
    if (t) await t.close()
    t = await createTestDb()
    holder.db = t.db
    await insertUser(t.db, ALICE)
    await insertUser(t.db, BOB)
  })

  afterAll(async () => {
    if (t) await t.close()
  })

  it("reads only the user's age, weight, goal and Workout Sessions since the given date", async () => {
    await t!.db.insert(userRecords).values([
      record(ALICE, 'health-profile', 'health-profile', {
        profile: { sex: 'female', age: 31, heightCm: 160, weightKg: 58.5, activity: 'light', goal: 'gain', updatedAt: 'x' },
        calorieGoal: 2100,
        waterGoal: 2000,
      }),
      record(ALICE, 'workout-session', 's-old', session('2026-11-01')),
      record(ALICE, 'workout-session', 's-1', session('2026-11-20', { effort: 'easy' })),
      record(ALICE, 'workout-session', 's-2', session('2026-12-01', { activity: 'running', moves: undefined })),
      record(ALICE, 'workout-session', 's-gone', session('2026-12-02'), true),
      record(ALICE, 'food-entry', 'f-1', { date: '2026-12-01', name: 'ข้าวมันไก่', kcal: 600 }),
      record(BOB, 'workout-session', 's-bob', session('2026-12-01')),
    ])

    const data = await readCoachData(ALICE, '2026-11-09')

    expect(data.profile).toEqual({ age: 31, weightKg: 58.5, goal: 'gain' })
    expect(data.sessions.map((s) => s.id)).toEqual(['s-1', 's-2'])
    expect(data.sessions[0]).toMatchObject({
      date: '2026-11-20',
      activity: 'weights',
      minutes: 30,
      effort: 'easy',
      moves: [{ moveId: 'bodyweight-squat', sets: 3, count: 12 }],
    })
    expect(data.sessions[1].moves).toBeUndefined()
    const text = JSON.stringify(data)
    for (const forbidden of ['ข้าว', 'female', '160', '2100', 'user-bob', 's-bob']) expect(text).not.toContain(forbidden)
  })

  it('returns no profile and no sessions for a user with nothing synced', async () => {
    expect(await readCoachData(BOB, '2026-11-09')).toEqual({ profile: null, sessions: [] })
  })
})
