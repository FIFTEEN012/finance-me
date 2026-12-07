import type { ExerciseEntry, HealthProfile } from '@/types'
import { MIN_INTAKE, burnedOn, recommend } from './fitness'

export interface DailyTarget {
  /** Calories before exercise, never under `floor`. */
  base: number
  burned: number
  total: number
  floor: number
  /** Why the plan keeps the user's weight instead of losing it. */
  protectedReason: 'minor' | 'underweight' | null
  /** The recommended goal, when it differs from the user's. Offered, never applied here. */
  suggested: number | null
}

export function dailyTarget(
  profile: HealthProfile,
  calorieGoal: number,
  exercise: ExerciseEntry[],
  date: string,
): DailyTarget {
  const protectedReason =
    profile.age < 18 ? 'minor' : recommend(profile).bmi < 18.5 ? 'underweight' : null
  const rec = recommend(protectedReason ? { ...profile, goal: 'maintain' } : profile).calories
  const floor = MIN_INTAKE[profile.sex]
  const base = Math.max(calorieGoal, floor, protectedReason ? rec : 0)
  const burned = burnedOn(exercise, date)
  return { base, burned, total: base + burned, floor, protectedReason, suggested: rec === calorieGoal ? null : rec }
}
