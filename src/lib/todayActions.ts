import { addDays } from './dates'
import { withDayStatus, type DayStatus } from './marathonProgress'
import type { MarathonSchedule, ScheduleEntry } from './marathonSchedule'
import { useNutritionStore } from '@/store/useNutritionStore'
import type { Dish, MealType, WeeklyPlan } from '@/types'

const loggedByPlan = (date: string, meal: MealType) =>
  useNutritionStore.getState().food.filter((e) => e.date === date && e.meal === meal && e.dishId)

/** Log the suggested Dish as eaten. Pressing again for the same meal logs nothing more. */
export function eatDish(date: string, meal: MealType, dish: Dish): void {
  if (loggedByPlan(date, meal).length > 0) return
  const { kcal, proteinG, carbsG, fatG } = dish
  useNutritionStore.getState().addFood({ date, meal, name: dish.name, kcal, proteinG, carbsG, fatG, dishId: dish.id })
}

/** Take back what "eaten" logged for the meal; Food Entries typed or photographed stay. */
export function undoDish(date: string, meal: MealType): void {
  const { deleteFood } = useNutritionStore.getState()
  loggedByPlan(date, meal).forEach((e) => deleteFood(e.id))
}

export interface ExerciseToday {
  /** The Weekly Plan's training day, null on a day it does not train. */
  weekly: 'todo' | 'done' | null
  /** The Marathon Plan's run, null on a day it has none. */
  run: (ScheduleEntry & { status: DayStatus }) | null
  /** Whether a Weekly Plan or Marathon Plan is still running, so an empty day means rest. */
  hasAnyPlan: boolean
}

export function exerciseToday(
  weekly: WeeklyPlan | null,
  marathon: { schedule: MarathonSchedule } | null,
  sessions: { id?: string; date: string; activity?: string }[],
  today: string,
): ExerciseToday {
  const day = weekly?.days.find((d) => d.date === today)
  const weeks = marathon?.schedule.weeks ?? []
  const todaysRuns = withDayStatus(
    weeks,
    sessions.map((s) => ({ date: s.date, activity: s.activity ?? '' })),
    today,
  ).flatMap((w) => w.entries)
  return {
    weekly: day ? (day.sessionId ? 'done' : 'todo') : null,
    run: todaysRuns.find((e) => e.date === today) ?? null,
    hasAnyPlan:
      (!!weekly && addDays(weekly.startDate, 6) >= today) ||
      weeks.some((w) => w.entries.some((e) => e.date >= today)),
  }
}
