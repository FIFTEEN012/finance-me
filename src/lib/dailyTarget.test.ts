import { describe, expect, it } from 'vitest'
import type { ExerciseEntry, HealthProfile } from '@/types'
import { recommend } from './fitness'
import { dailyTarget } from './dailyTarget'

const profile = (over: Partial<HealthProfile> = {}): HealthProfile => ({
  sex: 'male', age: 30, heightCm: 175, weightKg: 75, activity: 'light', goal: 'lose', updatedAt: '', ...over,
})
const run = (date: string, kcal: number) => ({ date, kcal }) as ExerciseEntry
const DAY = '2026-12-07'

describe('dailyTarget', () => {
  it('never goes below the minimum intake', () => {
    expect(dailyTarget(profile(), 1000, [], DAY).base).toBe(1500)
    expect(dailyTarget(profile({ sex: 'female' }), 1000, [], DAY).base).toBe(1200)
  })

  it("adds the day's exercise burn only", () => {
    const t = dailyTarget(profile(), 1900, [run(DAY, 200), run('2026-12-06', 500)], DAY)
    expect(t).toMatchObject({ base: 1900, burned: 200, total: 2100, floor: 1500, protectedReason: null })
  })

  it.each([
    ['minor', profile({ age: 17 })],
    ['underweight', profile({ heightCm: 175, weightKg: 56 })],
  ] as const)('plans to maintain, not lose, for a %s', (reason, p) => {
    const maintain = recommend({ ...p, goal: 'maintain' }).calories
    const t = dailyTarget(p, 1500, [], DAY)
    expect(t.protectedReason).toBe(reason)
    expect(t.base).toBe(Math.max(1500, maintain))
    expect(t.suggested).toBe(maintain === 1500 ? null : maintain)
  })

  it('suggests the recommended goal only when it differs', () => {
    const rec = recommend(profile()).calories
    expect(dailyTarget(profile(), rec, [], DAY).suggested).toBeNull()
    expect(dailyTarget(profile(), rec + 300, [], DAY).suggested).toBe(rec)
  })
})
