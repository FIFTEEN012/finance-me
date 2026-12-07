import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DailyPlanSettings, FoodEntry } from '@/types'
import { LIBRARY } from './dishes/library'
import { requestWeekMenu } from './mealPlanClient'

const settings: DailyPlanSettings = { avoid: ['seafood'], preference: { breakfast: 'any', lunch: 'any', dinner: 'any' } }
const eaten = (date: string, name: string) => ({ date, name }) as FoodEntry
const input = {
  startDate: '2026-12-20', target: 1800, floor: 1500, dishes: LIBRARY, settings,
  food: [eaten('2026-12-19', 'ของใหม่'), eaten('2026-12-19', 'ของใหม่'), eaten('2026-12-01', 'ของเก่า')],
}
const answer = (id: string) => ({
  menu: {
    startDate: '2026-12-20', source: 'ai', createdAt: '',
    days: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-2${i}`, meals: { lunch: id } })),
  },
})
const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

describe('requestWeekMenu', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends only allowed dishes and the names eaten in the last 14 days', async () => {
    respond(200, answer('dish-khao-man-gai'))
    const got = await requestWeekMenu(input)
    expect(got.menu.source).toBe('ai')
    expect(got.notice).toBeNull()
    const sent = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string)
    expect(sent.dishes.map((d: { id: string }) => d.id)).not.toContain('dish-khao-pad-shrimp')
    expect(sent.dishes[0]).not.toHaveProperty('tags')
    expect(sent.recent).toEqual(['ของใหม่'])
  })

  it.each([
    [429, { error: 'ครบแล้ว' }],
    [502, { error: 'พัง' }],
    [200, { nothing: true }],
    [200, answer('dish-khao-pad-shrimp')],
  ])('falls back to the rules with a notice on %i %j', async (status, body) => {
    respond(status, body)
    const got = await requestWeekMenu(input)
    expect(got.menu.source).toBe('rules')
    expect(got.menu.days).toHaveLength(7)
    expect(got.notice).toBeTruthy()
  })

  it('falls back to the rules when offline', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    const got = await requestWeekMenu(input)
    expect(got.menu.source).toBe('rules')
    expect(got.notice).toBeTruthy()
  })
})
