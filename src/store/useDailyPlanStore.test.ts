import { beforeEach, describe, expect, it } from 'vitest'
import { useDailyPlanStore } from './useDailyPlanStore'

const state = () => useDailyPlanStore.getState()
const egg = { name: 'ไข่ตุ๋น', meals: ['breakfast' as const], source: 'home' as const, kcal: 200, proteinG: 12, carbsG: 2, fatG: 14, tags: ['egg' as const] }

describe('daily plan store', () => {
  beforeEach(() => useDailyPlanStore.setState(useDailyPlanStore.getInitialState(), true))

  it('starts with nothing avoided and any food for every meal', () => {
    expect(state().settings).toEqual({ avoid: [], preference: { breakfast: 'any', lunch: 'any', dinner: 'any' } })
    expect(state().menu).toBeNull()
    expect(state().dishes).toEqual([])
  })

  it("adds, changes and deletes the user's own dishes", () => {
    const id = state().addDish(egg)
    expect(state().dishes).toEqual([{ ...egg, id }])
    state().updateDish(id, { ...egg, kcal: 220 })
    expect(state().dishes[0].kcal).toBe(220)
    state().deleteDish(id)
    expect(state().dishes).toEqual([])
  })

  it('swaps one meal of one day only', () => {
    state().setMenu({
      startDate: '2026-12-07',
      source: 'rules',
      createdAt: '2026-12-07T00:00:00.000Z',
      days: [
        { date: '2026-12-07', meals: { breakfast: 'a', lunch: 'b' } },
        { date: '2026-12-08', meals: { breakfast: 'a' } },
      ],
    })
    state().swapDish('2026-12-07', 'breakfast', 'z')
    expect(state().menu?.days).toEqual([
      { date: '2026-12-07', meals: { breakfast: 'z', lunch: 'b' } },
      { date: '2026-12-08', meals: { breakfast: 'a' } },
    ])
  })
})
