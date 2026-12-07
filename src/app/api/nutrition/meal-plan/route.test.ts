import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const generateContent = vi.hoisted(() => vi.fn())
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent }
  },
}))
vi.mock('@/lib/server-auth', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'eater' })) }))

import { POST } from './route'
import { getCurrentUser } from '@/lib/server-auth'
import type { WeekMenu } from '@/types'

const dish = (id: string, kcal: number, meals: string[], source = 'bought') => ({ id, name: id, meals, source, kcal })
const dishes = [
  dish('b1', 450, ['breakfast']), dish('b2', 460, ['breakfast']), dish('bh', 450, ['breakfast'], 'home'),
  dish('l1', 600, ['lunch']), dish('l2', 610, ['lunch']),
  dish('d1', 450, ['dinner']), dish('d2', 440, ['dinner']), dish('huge', 2000, ['dinner']),
]
const body = {
  startDate: '2026-12-07', target: 1500, floor: 1200,
  preference: { breakfast: 'bought', lunch: 'any', dinner: 'any' }, dishes, recent: ['ข้าวมันไก่'],
}
const request = (payload: unknown = body) =>
  new Request('http://localhost/api/nutrition/meal-plan', { method: 'POST', body: JSON.stringify(payload) })

let userSeq = 0
const signInAsNewUser = () =>
  vi.mocked(getCurrentUser).mockResolvedValue({ id: `eater-${++userSeq}` } as Awaited<ReturnType<typeof getCurrentUser>>)
const reply = (...days: object[]) => generateContent.mockResolvedValue({ text: JSON.stringify({ days }) })
const menuFrom = async (response: Response) => ((await response.json()) as { menu: WeekMenu }).menu
const week = (day: object) => Array.from({ length: 7 }, () => day)

describe('POST /api/nutrition/meal-plan', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.GEMINI_API_KEY = 'test-key'
    signInAsNewUser()
  })

  it('refuses without sign-in, a good body or a key, without calling Gemini', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null)
    expect((await POST(request())).status).toBe(401)
    expect((await POST(request({ ...body, target: 'many' }))).status).toBe(400)
    delete process.env.GEMINI_API_KEY
    expect((await POST(request())).status).toBe(503)
    expect(generateContent).not.toHaveBeenCalled()
  })

  it('allows 5 plans a day', async () => {
    reply()
    for (let i = 0; i < 5; i++) expect((await POST(request())).status).toBe(200)
    expect((await POST(request())).status).toBe(429)
  })

  it('returns the dishes AI picked', async () => {
    reply(...week({ breakfast: 'b2', lunch: 'l2', dinner: 'd2' }))
    const menu = await menuFrom(await POST(request()))
    expect(menu.source).toBe('ai')
    expect(menu.days).toHaveLength(7)
    expect(menu.days[6]).toEqual({ date: '2026-12-13', meals: { breakfast: 'b2', lunch: 'l2', dinner: 'd2' } })
  })

  it('replaces an unknown, wrong-meal or wrong-source id by the rules', async () => {
    reply({ breakfast: 'bh', lunch: 'made-up', dinner: 'l1' })
    const [first] = (await menuFrom(await POST(request()))).days
    expect(['b1', 'b2']).toContain(first.meals.breakfast)
    expect(['l1', 'l2']).toContain(first.meals.lunch)
    expect(['d1', 'd2']).toContain(first.meals.dinner)
  })

  it('replaces a whole day that is far over the target', async () => {
    reply(...week({ breakfast: 'b1', lunch: 'l1', dinner: 'huge' }))
    const menu = await menuFrom(await POST(request()))
    expect(menu.days.every((d) => d.meals.dinner !== 'huge')).toBe(true)
    expect(menu.source).toBe('rules')
  })

  it.each(['not json', '{}', '{"days":"x"}', ''])('uses the rules for the answer %j', async (text) => {
    generateContent.mockResolvedValue({ text })
    const menu = await menuFrom(await POST(request()))
    expect(menu.source).toBe('rules')
    expect(menu.days).toHaveLength(7)
  })

  it('sends Gemini the dishes and recent food, and no profile', async () => {
    reply()
    await POST(request({ ...body, weightKg: 75, age: 30 }))
    const prompt = generateContent.mock.calls[0][0].contents[0].parts[0].text as string
    expect(prompt).toContain('ข้าวมันไก่')
    expect(prompt).toContain('b1')
    expect(prompt).not.toMatch(/weightKg|"age"/)
  })

  it('answers 502 without details when Gemini fails', async () => {
    generateContent.mockRejectedValue(new Error('secret detail'))
    const response = await POST(request())
    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('secret detail')
  })
})
