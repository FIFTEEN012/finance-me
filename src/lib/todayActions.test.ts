import { beforeEach, describe, expect, it } from 'vitest'
import { eatDish, exerciseToday, undoDish } from './todayActions'
import { useNutritionStore } from '@/store/useNutritionStore'
import type { Dish, WeeklyPlan } from '@/types'

const TODAY = '2026-12-07'

const dish: Dish = {
  id: 'd1', name: 'ข้าวกะเพราไก่', meals: ['lunch'], source: 'bought',
  kcal: 600, proteinG: 30, carbsG: 70, fatG: 20, tags: ['chicken'],
}

const food = () => useNutritionStore.getState().food

describe('eating a suggested Dish', () => {
  beforeEach(() => useNutritionStore.setState({ food: [] }))

  it('logs one Food Entry carrying the Dish', () => {
    eatDish(TODAY, 'lunch', dish)
    expect(food()).toHaveLength(1)
    expect(food()[0]).toMatchObject({
      date: TODAY, meal: 'lunch', name: 'ข้าวกะเพราไก่', kcal: 600,
      proteinG: 30, carbsG: 70, fatG: 20, dishId: 'd1',
    })
  })

  it('logs nothing more on a second press', () => {
    eatDish(TODAY, 'lunch', dish)
    eatDish(TODAY, 'lunch', dish)
    expect(food()).toHaveLength(1)
  })

  it('undo removes only what the button logged', () => {
    useNutritionStore.getState().addFood({ date: TODAY, meal: 'lunch', name: 'ชาเย็น', kcal: 200 })
    eatDish(TODAY, 'lunch', dish)
    eatDish(TODAY, 'dinner', dish)
    undoDish(TODAY, 'lunch')
    expect(food().map((e) => [e.meal, e.name])).toEqual(
      expect.arrayContaining([['lunch', 'ชาเย็น'], ['dinner', 'ข้าวกะเพราไก่']]),
    )
    expect(food()).toHaveLength(2)
  })
})

const weekly = (date: string, sessionId?: string) =>
  ({ id: 'w', startDate: date, days: [{ date, plan: {}, sessionId }] }) as unknown as WeeklyPlan

const marathon = (date: string) => ({
  schedule: { weeks: [{ entries: [{ date, kind: 'easy' as const, distanceKm: 5 }] }], shortage: null },
})

describe("today's exercise", () => {
  it('shows a Weekly Plan day to do, and done once logged', () => {
    expect(exerciseToday(weekly(TODAY), null, [], TODAY)).toEqual({ weekly: 'todo', run: null, hasAnyPlan: true })
    expect(exerciseToday(weekly(TODAY, 's1'), null, [{ id: 's1', date: TODAY, activity: 'gym' }], TODAY).weekly).toBe('done')
  })

  it('keeps a Weekly Plan current through its seventh day', () => {
    expect(exerciseToday(weekly('2026-12-01'), null, [], TODAY).hasAnyPlan).toBe(true)
    expect(exerciseToday(weekly('2026-11-30'), null, [], TODAY).hasAnyPlan).toBe(false)
  })

  it('shows a Marathon Plan run day with its status', () => {
    expect(exerciseToday(null, marathon(TODAY), [], TODAY).run).toEqual({
      date: TODAY, kind: 'easy', distanceKm: 5, status: 'upcoming',
    })
    expect(exerciseToday(null, marathon(TODAY), [{ id: 's', date: TODAY, activity: 'run' }], TODAY).run?.status).toBe('done')
  })

  it('shows both when both plans have today', () => {
    const both = exerciseToday(weekly(TODAY), marathon(TODAY), [], TODAY)
    expect(both.weekly).toBe('todo')
    expect(both.run?.distanceKm).toBe(5)
  })

  it('tells a rest day apart from having no plan', () => {
    expect(exerciseToday(weekly('2026-12-09'), marathon('2026-12-10'), [], TODAY)).toEqual({
      weekly: null, run: null, hasAnyPlan: true,
    })
    expect(exerciseToday(null, null, [], TODAY)).toEqual({ weekly: null, run: null, hasAnyPlan: false })
  })

  it('does not count a plan that is entirely in the past', () => {
    expect(exerciseToday(weekly('2026-11-01'), marathon('2026-11-02'), [], TODAY).hasAnyPlan).toBe(false)
  })
})
