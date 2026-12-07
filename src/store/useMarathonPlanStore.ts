'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { buildMarathonSchedule, type MarathonSchedule, type ScheduleInput } from '@/lib/marathonSchedule'
import { useNutritionStore } from './useNutritionStore'

/** What the user chooses; the recent runs are read from their Workout Sessions. */
export type MarathonPlanInput = Omit<ScheduleInput, 'recentRuns'>

/** Done and missed days are not part of it: see withDayStatus. */
export type MarathonPlan = Pick<ScheduleInput, 'raceDay' | 'distance' | 'level' | 'runWeekdays'> & {
  schedule: MarathonSchedule
}

interface MarathonPlanStore {
  /** The one active Marathon Plan, or null. */
  plan: MarathonPlan | null
  /**
   * Builds and stores a plan. While there is one already, nothing changes and it
   * returns false unless `replace` is set, which a caller does once the user agrees.
   */
  createPlan: (input: MarathonPlanInput, options?: { replace?: boolean }) => boolean
  deletePlan: () => void
}

// One record per user, synced as 'marathon-plan' (src/lib/sync/settingsKinds.ts).
export const useMarathonPlanStore = create<MarathonPlanStore>()(
  persist(
    (set, get) => ({
      plan: null,
      createPlan: (input, options) => {
        if (get().plan && !options?.replace) return false
        const { raceDay, distance, level, runWeekdays } = input
        const recentRuns = useNutritionStore
          .getState()
          .exercise.flatMap((s) =>
            s.activity === 'run' && s.distanceKm !== undefined ? [{ date: s.date, distanceKm: s.distanceKm }] : [],
          )
        const schedule = buildMarathonSchedule({ ...input, recentRuns })
        set({ plan: { raceDay, distance, level, runWeekdays, schedule } })
        return true
      },
      deletePlan: () => set({ plan: null }),
    }),
    { name: 'finance-marathon-plan' }
  )
)
