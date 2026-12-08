import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  const data = new Map<string, string>()
  const ls = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
  // zustand's persist reads window.localStorage
  Object.defineProperty(globalThis, 'window', { value: { localStorage: ls }, configurable: true, writable: true })
})

import { useMarathonPlanStore, type MarathonPlanInput } from './useMarathonPlanStore'
import { useNutritionStore } from './useNutritionStore'
import { useWorkoutPlanStore } from './useWorkoutPlanStore'

/** A Monday; Race Day is the Sunday 12 weeks later. */
const today = '2026-12-07'
const half: MarathonPlanInput = {
  raceDay: '2027-02-28',
  distance: 'half',
  level: 'beginner',
  runWeekdays: [2, 4, 0],
  today,
}
const tenK: MarathonPlanInput = { ...half, distance: '10k', raceDay: '2027-01-31' }

const plan = () => useMarathonPlanStore.getState().plan
const create = (input: MarathonPlanInput, options?: { replace?: boolean }) =>
  useMarathonPlanStore.getState().createPlan(input, options)

beforeEach(() => {
  useMarathonPlanStore.setState({ plan: null })
  useNutritionStore.setState({ exercise: [] })
})

describe('createPlan', () => {
  it('stores the choices with the schedule built from them, ending on Race Day', () => {
    expect(create(half)).toBe(true)

    expect(plan()).toMatchObject({
      raceDay: '2027-02-28',
      distance: 'half',
      level: 'beginner',
      runWeekdays: [2, 4, 0],
    })
    expect(plan()?.schedule.weeks).toHaveLength(12)
    expect(plan()?.schedule.weeks[0].entries[0]).toEqual({ date: '2026-12-08', kind: 'easy', distanceKm: 3 })
    expect(plan()?.schedule.weeks[11].entries.at(-1)).toEqual({ date: '2027-02-28', kind: 'race', distanceKm: 21.0975 })
  })

  it('starts the long run from the runs logged lately', () => {
    const { addExercise } = useNutritionStore.getState()
    addExercise({ date: '2026-12-01', activity: 'run', name: 'วิ่ง', minutes: 60, kcal: 500, distanceKm: 9 })
    addExercise({ date: '2026-12-02', activity: 'cycle', name: 'ปั่น', minutes: 60, kcal: 500, distanceKm: 40 })

    create(half)

    expect(plan()?.schedule.weeks[0].entries.at(-1)).toMatchObject({ kind: 'long', distanceKm: 9 })
  })

  it('leaves the active plan alone and says so, unless told to replace it', () => {
    create(half)

    expect(create(tenK)).toBe(false)
    expect(plan()?.distance).toBe('half')

    expect(create(tenK, { replace: true })).toBe(true)
    expect(plan()?.distance).toBe('10k')
    expect(plan()?.schedule.weeks).toHaveLength(8)
  })

  it('does not touch the Weekly Plan', () => {
    const before = useWorkoutPlanStore.getState().weekly
    create(half)
    expect(useWorkoutPlanStore.getState().weekly).toBe(before)
  })
})

describe('deletePlan', () => {
  it('removes the plan, so a new one can be created', () => {
    create(half)
    useMarathonPlanStore.getState().deletePlan()

    expect(plan()).toBeNull()
    expect(create(tenK)).toBe(true)
  })
})

describe('recent result', () => {
  const result = { distanceKm: 5, seconds: 1800 } as const

  it('is kept in the plan, and through a new one', () => {
    create(half)
    useMarathonPlanStore.getState().setRecentResult(result)
    expect(plan()?.recentResult).toEqual(result)

    create(tenK, { replace: true })
    expect(plan()?.recentResult).toEqual(result)
  })

  it('does nothing without a plan', () => {
    useMarathonPlanStore.getState().setRecentResult(result)
    expect(plan()).toBeNull()
  })
})
