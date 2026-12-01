'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { EffortRating, ExerciseEntry, PlanMove, SessionMove, WeeklyPlan, WorkoutPlan } from '@/types'
import { exerciseLabel } from '@/lib/fitness'
import { planFormat, planFromSession, withPreviousValues } from '@/lib/workoutPlan'
import { useNutritionStore } from '@/store/useNutritionStore'

/** A Workout Plan being done now, with which sets are ticked off. */
export interface ActivePlan {
  plan: WorkoutPlan
  startedAt: string
  /** done[moveIndex][setIndex] */
  done: boolean[][]
}

/** The Moves of an active plan as a Workout Session records them: ticked sets only, with the plan's rest. */
export function sessionMoves(active: ActivePlan): SessionMove[] {
  return active.plan.moves
    .map((m, i) => ({
      moveId: m.moveId,
      sets: (active.done[i] ?? []).filter(Boolean).length,
      count: m.count,
      restSeconds: m.restSeconds,
    }))
    .filter((m) => m.sets > 0)
}

/** The Weekly Plan with the day `plan` was opened from marked done by `sessionId`; unchanged when the plan is not from this Weekly Plan. */
function markWeeklyDayDone(weekly: WeeklyPlan | null, plan: WorkoutPlan, sessionId: string): WeeklyPlan | null {
  const ref = plan.weeklyDay
  if (!weekly || !ref || ref.weeklyPlanId !== weekly.id) return weekly
  if (!weekly.days.some((d) => d.date === ref.date)) return weekly
  return { ...weekly, days: weekly.days.map((d) => (d.date === ref.date ? { ...d, sessionId } : d)) }
}

/**
 * The Weekly Plan with the Coach's Effort Rating change to `undone` put back
 * in the day `draft` was opened from (the first Move there with the same id
 * and previous values); unchanged when the draft is not from this Weekly Plan.
 */
function undoInWeeklyDay(weekly: WeeklyPlan | null, draft: WorkoutPlan, undone: PlanMove): WeeklyPlan | null {
  const ref = draft.weeklyDay
  if (!weekly || !ref || ref.weeklyPlanId !== weekly.id || !undone.previous) return weekly
  const { sets, count } = undone.previous
  const days = weekly.days.map((d) => {
    if (d.date !== ref.date) return d
    const i = d.plan.moves.findIndex(
      (m) => m.moveId === undone.moveId && m.previous?.sets === sets && m.previous?.count === count,
    )
    if (i < 0) return d
    return { ...d, plan: { ...d.plan, moves: d.plan.moves.map((m, j) => (j === i ? withPreviousValues(m) : m)) } }
  })
  return { ...weekly, days }
}

export interface FinishInput {
  date: string
  minutes: number
  kcal: number
  /** Optional Effort Rating; left off the Workout Session when skipped. */
  effort?: EffortRating
}

export const WORKOUT_PLAN_STORE_KEY = 'finance-workout-plan'

interface WorkoutPlanStore {
  /** The one in-progress Workout Plan, or null. */
  active: ActivePlan | null
  /** A Workout Plan being edited before it starts, or null. */
  draft: WorkoutPlan | null
  /** Puts a plan in the editor (used by the builder and "repeat"). */
  setDraft: (plan: WorkoutPlan | null) => void
  /**
   * Puts back the previous values of the draft's Move at `moveIndex` (undoing
   * the Coach's Effort Rating change), in the draft and in the Weekly Plan day
   * it was opened from, so reopening the day keeps them.
   */
  undoEffortChange: (moveIndex: number) => void
  /** Starts `plan` as the one in-progress plan, replacing any other, and clears the draft. */
  startPlan: (plan: WorkoutPlan) => void
  /**
   * Starts a new Workout Plan like a logged Workout Session (replacing any
   * active plan; ask first). False, and nothing changes, when it has no Moves to repeat.
   */
  repeatSession: (entry: ExerciseEntry) => boolean
  /** Ticks or un-ticks one set of the active plan. */
  toggleSet: (moveIndex: number, setIndex: number) => void
  /** Logs the active plan as a Workout Session (ticked sets only) and clears it. */
  finishPlan: (input: FinishInput) => void
  /** Drops the active plan without logging anything. */
  cancelPlan: () => void
  /** The user's one Weekly Plan, or null. */
  weekly: WeeklyPlan | null
  /** Makes `weekly` the Weekly Plan, replacing any other (ask first). */
  setWeeklyPlan: (weekly: WeeklyPlan | null) => void
  /**
   * Puts the Weekly Plan's Workout Plan for `date` in the editor, tagged with
   * its day so finishing it marks the day done. False on a rest day.
   */
  openWeeklyDay: (date: string) => boolean
}

export const useWorkoutPlanStore = create<WorkoutPlanStore>()(
  persist(
    (set, get) => ({
      active: null,
      draft: null,
      weekly: null,
      setDraft: (plan) => set({ draft: plan }),
      undoEffortChange: (moveIndex) => {
        const { draft, weekly } = get()
        const move = draft?.moves[moveIndex]
        if (!draft || !move?.previous) return
        set({
          draft: { ...draft, moves: draft.moves.map((m, i) => (i === moveIndex ? withPreviousValues(m) : m)) },
          weekly: undoInWeeklyDay(weekly, draft, move),
        })
      },
      startPlan: (plan) =>
        set({
          draft: null,
          active: {
            plan,
            startedAt: new Date().toISOString(),
            done: plan.moves.map((m) => Array.from({ length: m.sets }, () => false)),
          },
        }),
      repeatSession: (entry) => {
        const plan = planFromSession(entry)
        if (!plan) return false
        get().startPlan(plan)
        return true
      },
      toggleSet: (moveIndex, setIndex) =>
        set((s) => {
          if (!s.active) return s
          const done = s.active.done.map((sets, i) =>
            i === moveIndex ? sets.map((d, j) => (j === setIndex ? !d : d)) : sets
          )
          return { active: { ...s.active, done } }
        }),
      finishPlan: ({ date, minutes, kcal, effort }) => {
        const active = get().active
        if (!active) return
        const sessionId = useNutritionStore.getState().addExercise({
          date,
          activity: active.plan.activity,
          name: exerciseLabel(active.plan.activity),
          minutes,
          kcal,
          moves: sessionMoves(active),
          planFormat: planFormat(active.plan),
          ...(effort ? { effort } : {}),
        })
        set({ active: null, weekly: markWeeklyDayDone(get().weekly, active.plan, sessionId) })
      },
      cancelPlan: () => set({ active: null }),
      setWeeklyPlan: (weekly) => set({ weekly }),
      openWeeklyDay: (date) => {
        const weekly = get().weekly
        const day = weekly?.days.find((d) => d.date === date)
        if (!weekly || !day) return false
        set({
          draft: {
            ...day.plan,
            weeklyDay: { weeklyPlanId: weekly.id, date, ...(weekly.source === 'coach' ? { byCoach: true } : {}) },
          },
        })
        return true
      },
    }),
    { name: WORKOUT_PLAN_STORE_KEY }
  )
)
