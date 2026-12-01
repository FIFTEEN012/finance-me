import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WeeklyPlan, WorkoutPlan } from '@/types'

const storage = vi.hoisted(() => {
  const data = new Map<string, string>()
  const ls = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  }
  // zustand's persist reads window.localStorage
  Object.defineProperty(globalThis, 'window', { value: { localStorage: ls }, configurable: true, writable: true })
  return data
})

import { useWorkoutPlanStore } from './useWorkoutPlanStore'
import { useNutritionStore } from './useNutritionStore'

const pushUps: WorkoutPlan = {
  activity: 'weights',
  moves: [
    { moveId: 'push-up', sets: 3, count: 10, restSeconds: 60 },
    { moveId: 'forearm-plank', sets: 2, count: 30, restSeconds: 30 },
  ],
}

beforeEach(() => {
  useWorkoutPlanStore.setState({ active: null, draft: null, weekly: null })
  useNutritionStore.setState({ exercise: [] })
})

describe('startPlan', () => {
  it('holds one Workout Plan at a time: starting another replaces it', () => {
    const store = useWorkoutPlanStore.getState()
    store.startPlan(pushUps)
    store.startPlan({ activity: 'yoga', moves: [{ moveId: 'forearm-plank', sets: 1, count: 20, restSeconds: 0 }] })

    const { active } = useWorkoutPlanStore.getState()
    expect(active?.plan.activity).toBe('yoga')
    expect(active?.plan.moves).toHaveLength(1)
  })
})

describe('plan format', () => {
  const circuit: WorkoutPlan = { ...pushUps, format: 'circuit' }

  it('keeps the format of a draft', () => {
    useWorkoutPlanStore.getState().setDraft(circuit)
    expect(useWorkoutPlanStore.getState().draft?.format).toBe('circuit')
  })

  it('starts a circuit as a circuit, one tick per round of each Move', () => {
    useWorkoutPlanStore.getState().startPlan(circuit)
    const { active } = useWorkoutPlanStore.getState()
    expect(active?.plan.format).toBe('circuit')
    expect(active?.done).toEqual([[false, false, false], [false, false]])
  })
})

describe('finishPlan', () => {
  it('logs a Workout Session with the ticked sets of each Move and clears the plan', () => {
    const store = useWorkoutPlanStore.getState()
    store.startPlan(pushUps)
    store.toggleSet(0, 0)
    store.toggleSet(0, 1)
    store.toggleSet(1, 0)
    store.toggleSet(1, 1)
    store.toggleSet(1, 1) // un-tick

    useWorkoutPlanStore.getState().finishPlan({ date: '2026-11-25', minutes: 12, kcal: 70 })

    const [session] = useNutritionStore.getState().exercise
    expect(session).toMatchObject({
      date: '2026-11-25',
      activity: 'weights',
      minutes: 12,
      kcal: 70,
      planFormat: 'straight',
      moves: [
        { moveId: 'push-up', sets: 2, count: 10, restSeconds: 60 },
        { moveId: 'forearm-plank', sets: 1, count: 30, restSeconds: 30 },
      ],
    })
    expect(useWorkoutPlanStore.getState().active).toBeNull()
  })

  it('leaves out a Move with no ticked sets', () => {
    const store = useWorkoutPlanStore.getState()
    store.startPlan(pushUps)
    store.toggleSet(1, 0)

    useWorkoutPlanStore.getState().finishPlan({ date: '2026-11-25', minutes: 5, kcal: 25 })

    expect(useNutritionStore.getState().exercise[0].moves).toEqual([{ moveId: 'forearm-plank', sets: 1, count: 30, restSeconds: 30 }])
  })
})

describe('finishPlan with an Effort Rating', () => {
  it('stores the Effort Rating on the Workout Session', () => {
    useWorkoutPlanStore.getState().startPlan(pushUps)
    useWorkoutPlanStore.getState().toggleSet(0, 0)

    useWorkoutPlanStore.getState().finishPlan({ date: '2026-11-25', minutes: 5, kcal: 25, effort: 'hard' })

    expect(useNutritionStore.getState().exercise[0].effort).toBe('hard')
  })

  it('saves the Workout Session without an Effort Rating when it is skipped', () => {
    useWorkoutPlanStore.getState().startPlan(pushUps)
    useWorkoutPlanStore.getState().toggleSet(0, 0)

    useWorkoutPlanStore.getState().finishPlan({ date: '2026-11-25', minutes: 5, kcal: 25 })

    const [session] = useNutritionStore.getState().exercise
    expect(session).not.toHaveProperty('effort')
    expect(session.minutes).toBe(5)
  })
})

describe('cancelPlan', () => {
  it('drops the plan without logging a Workout Session', () => {
    const store = useWorkoutPlanStore.getState()
    store.startPlan(pushUps)
    store.toggleSet(0, 0)

    useWorkoutPlanStore.getState().cancelPlan()

    expect(useWorkoutPlanStore.getState().active).toBeNull()
    expect(useNutritionStore.getState().exercise).toEqual([])
  })
})

describe('repeatSession', () => {
  it('starts a Workout Plan with the same Moves, sets and count as a logged Workout Session', () => {
    const store = useWorkoutPlanStore.getState()
    store.startPlan(pushUps)
    store.toggleSet(0, 0)
    store.toggleSet(0, 1)
    store.toggleSet(1, 0)
    useWorkoutPlanStore.getState().finishPlan({ date: '2026-11-24', minutes: 10, kcal: 60 })
    const [session] = useNutritionStore.getState().exercise

    expect(useWorkoutPlanStore.getState().repeatSession(session)).toBe(true)

    const { active } = useWorkoutPlanStore.getState()
    expect(active?.plan.activity).toBe('weights')
    expect(active?.plan.moves.map(({ moveId, sets, count }) => ({ moveId, sets, count }))).toEqual([
      { moveId: 'push-up', sets: 2, count: 10 },
      { moveId: 'forearm-plank', sets: 1, count: 30 },
    ])
    expect(active?.done).toEqual([[false, false], [false]])
  })

  it('repeats a circuit as a circuit with the rest the session used', () => {
    const store = useWorkoutPlanStore.getState()
    store.startPlan({
      activity: 'hiit',
      format: 'circuit',
      moves: [{ moveId: 'push-up', sets: 3, count: 15, restSeconds: 20 }],
    })
    store.toggleSet(0, 0)
    useWorkoutPlanStore.getState().finishPlan({ date: '2026-11-24', minutes: 5, kcal: 40 })
    const [session] = useNutritionStore.getState().exercise
    expect(session.planFormat).toBe('circuit')

    useWorkoutPlanStore.getState().repeatSession(session)

    const { active } = useWorkoutPlanStore.getState()
    expect(active?.plan.format).toBe('circuit')
    // push-up recommends 60 s; the session rested 20 s
    expect(active?.plan.moves).toEqual([{ moveId: 'push-up', sets: 1, count: 15, restSeconds: 20 }])
  })

  it('does nothing for a quick log with no Moves', () => {
    const quick = { id: 'q', date: '2026-11-24', activity: 'running', name: 'วิ่ง', minutes: 30, kcal: 300, createdAt: '' }
    expect(useWorkoutPlanStore.getState().repeatSession(quick)).toBe(false)
    expect(useWorkoutPlanStore.getState().active).toBeNull()
  })
})

const week: WeeklyPlan = {
  id: 'week-1',
  startDate: '2026-12-07',
  choices: { weekdays: [1, 3], minutes: 30, equipment: 'bodyweight', level: 'beginner', goal: 'maintain' },
  source: 'builder',
  days: [
    { date: '2026-12-07', focus: 'upper', plan: pushUps },
    { date: '2026-12-09', focus: 'core', plan: { activity: 'weights', moves: [{ moveId: 'forearm-plank', sets: 2, count: 30, restSeconds: 30 }] } },
  ],
  createdAt: '2026-12-07T08:00:00Z',
}

describe('Weekly Plan', () => {
  it('holds one Weekly Plan: planning again replaces it', () => {
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan(week)
    store.setWeeklyPlan({ ...week, id: 'week-2', days: [week.days[1]] })
    expect(useWorkoutPlanStore.getState().weekly).toMatchObject({ id: 'week-2', days: [week.days[1]] })
  })

  it("opens a day's Workout Plan in the plan editor", () => {
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan(week)
    expect(store.openWeeklyDay('2026-12-09')).toBe(true)
    expect(useWorkoutPlanStore.getState().draft).toEqual({
      ...week.days[1].plan,
      weeklyDay: { weeklyPlanId: 'week-1', date: '2026-12-09' },
    })
    expect(store.openWeeklyDay('2026-12-08')).toBe(false) // a rest day
  })

  it("marks a Coach plan's day as drafted by the Coach, so the editor shows the medical notice", () => {
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan({ ...week, source: 'coach' })
    store.openWeeklyDay('2026-12-09')
    expect(useWorkoutPlanStore.getState().draft?.weeklyDay).toEqual({ weeklyPlanId: 'week-1', date: '2026-12-09', byCoach: true })
    // Still marked after the Weekly Plan is replaced by a builder one.
    store.setWeeklyPlan({ ...week, id: 'week-2' })
    expect(useWorkoutPlanStore.getState().draft?.weeklyDay?.byCoach).toBe(true)
  })

  it('marks the day done with the Workout Session that finishing its plan logged', () => {
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan(week)
    store.openWeeklyDay('2026-12-07')
    // edited in the editor before starting
    const draft = useWorkoutPlanStore.getState().draft!
    store.startPlan({ ...draft, moves: draft.moves.slice(0, 1) })
    useWorkoutPlanStore.getState().toggleSet(0, 0)
    // a missed Monday done on Thursday still counts for Monday
    useWorkoutPlanStore.getState().finishPlan({ date: '2026-12-10', minutes: 5, kcal: 30 })

    const [session] = useNutritionStore.getState().exercise
    const { weekly } = useWorkoutPlanStore.getState()
    expect(weekly?.days[0].sessionId).toBe(session.id)
    expect(weekly?.days[1].sessionId).toBeUndefined()
    expect(session).not.toHaveProperty('weeklyDay')
  })

  it("undoing a Coach Effort Rating change keeps the previous values in the Weekly Plan's day, so reopening the day shows them", () => {
    const adjusted = {
      ...week,
      source: 'coach' as const,
      days: week.days.map((d, i) =>
        i === 1
          ? { ...d, plan: { ...d.plan, moves: [{ moveId: 'push-up', sets: 3, count: 12, restSeconds: 60, previous: { sets: 3, count: 10 } }, ...d.plan.moves] } }
          : d,
      ),
    }
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan(adjusted)
    store.openWeeklyDay('2026-12-09')
    useWorkoutPlanStore.getState().undoEffortChange(0)

    const undone = { moveId: 'push-up', sets: 3, count: 10, restSeconds: 60 }
    expect(useWorkoutPlanStore.getState().draft?.moves[0]).toEqual(undone)
    expect(useWorkoutPlanStore.getState().weekly?.days[1].plan.moves[0]).toEqual(undone)
    // The other days are untouched.
    expect(useWorkoutPlanStore.getState().weekly?.days[0]).toEqual(adjusted.days[0])

    useWorkoutPlanStore.getState().setDraft(null)
    useWorkoutPlanStore.getState().openWeeklyDay('2026-12-09')
    expect(useWorkoutPlanStore.getState().draft?.moves[0]).toEqual(undone)
  })

  it('undoing in a draft that is not from the Weekly Plan changes only the draft', () => {
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan(week)
    store.setDraft({ activity: 'weights', moves: [{ moveId: 'push-up', sets: 4, count: 10, restSeconds: 60, previous: { sets: 3, count: 10 } }] })
    useWorkoutPlanStore.getState().undoEffortChange(0)
    expect(useWorkoutPlanStore.getState().draft?.moves[0]).toEqual({ moveId: 'push-up', sets: 3, count: 10, restSeconds: 60 })
    expect(useWorkoutPlanStore.getState().weekly).toEqual(week)
  })

  it('does not mark a day of a Weekly Plan that replaced the one the plan came from', () => {
    const store = useWorkoutPlanStore.getState()
    store.setWeeklyPlan(week)
    store.openWeeklyDay('2026-12-07')
    store.startPlan(useWorkoutPlanStore.getState().draft!)
    store.setWeeklyPlan({ ...week, id: 'week-2' })
    useWorkoutPlanStore.getState().finishPlan({ date: '2026-12-07', minutes: 5, kcal: 30 })

    expect(useNutritionStore.getState().exercise).toHaveLength(1)
    expect(useWorkoutPlanStore.getState().weekly?.days.every((d) => !d.sessionId)).toBe(true)
  })
})

describe('persistence', () => {
  it('keeps the in-progress plan and its ticks after a reload', async () => {
    useWorkoutPlanStore.getState().startPlan(pushUps)
    useWorkoutPlanStore.getState().toggleSet(0, 2)
    expect(storage.has('finance-workout-plan')).toBe(true)

    vi.resetModules()
    const reloaded = (await import('./useWorkoutPlanStore')).useWorkoutPlanStore

    const { active } = reloaded.getState()
    expect(active?.plan).toEqual(pushUps)
    expect(active?.done[0]).toEqual([false, false, true])
  })
})
