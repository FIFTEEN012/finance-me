import type { DailyPlanSettings, Dish, DishTag, FoodEntry, MainMeal, MealType, WeekMenu } from '@/types'
import { addDays } from './dates'

export const MAIN_MEALS: MainMeal[] = ['breakfast', 'lunch', 'dinner']
const SHARE: Record<MainMeal, number> = { breakfast: 0.3, lunch: 0.4, dinner: 0.3 }
/** A main meal is never suggested lighter than this. */
const MIN_MAIN_KCAL = 250
const SNACK_FROM_KCAL = 150
/** How many kcal further from the share a dish may be before a repeat is preferred. */
const REPEAT_COST = 150

type Picks = Partial<Record<MealType, Dish>>

export const allowedDishes = (dishes: Dish[], avoid: DishTag[]): Dish[] =>
  dishes.filter((d) => !d.tags.some((tag) => avoid.includes(tag)))

/** Every dish that may be suggested for a meal. */
export function dishesFor(meal: MealType, dishes: Dish[], settings: DailyPlanSettings): Dish[] {
  const allowed = allowedDishes(dishes, settings.avoid).filter((d) => d.meals.includes(meal))
  if (meal === 'snack') return allowed
  const wanted = settings.preference[meal]
  return allowed.filter((d) => d.kcal >= MIN_MAIN_KCAL && (wanted === 'any' || d.source === wanted))
}

function nearest(candidates: Dish[], kcal: number, used: Map<string, number> = new Map()): Dish | undefined {
  const score = (d: Dish) => Math.abs(d.kcal - kcal) + REPEAT_COST * (used.get(d.id) ?? 0)
  return [...candidates].sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id))[0]
}

const sum = (picks: Picks) => Object.values(picks).reduce((total, d) => total + d.kcal, 0)

/** Makes suggested meals bigger, smallest step first, until the day reaches `needed`. */
function raise(picks: Picks, meals: MainMeal[], needed: number, dishes: Dish[], settings: DailyPlanSettings) {
  while (sum(picks) < needed) {
    const steps = meals.flatMap((meal) => {
      const current = picks[meal]
      if (!current) return []
      const taken = new Set(Object.values(picks).map((d) => d.id))
      const next = dishesFor(meal, dishes, settings)
        .filter((d) => d.kcal > current.kcal && !taken.has(d.id))
        .sort((a, b) => a.kcal - b.kcal || a.id.localeCompare(b.id))[0]
      return next ? [{ meal, next, step: next.kcal - current.kcal }] : []
    })
    const smallest = steps.sort((a, b) => a.step - b.step)[0]
    if (!smallest) return
    picks[smallest.meal] = smallest.next
  }
}

function pickDay(
  target: number,
  floor: number,
  dishes: Dish[],
  settings: DailyPlanSettings,
  used: Map<string, number>,
  previous: Picks,
): Picks {
  const picks: Picks = {}
  for (const meal of MAIN_MEALS) {
    const taken = new Set(Object.values(picks).map((d) => d.id))
    const candidates = dishesFor(meal, dishes, settings).filter((d) => !taken.has(d.id))
    const fresh = candidates.filter((d) => d.id !== previous[meal]?.id)
    const dish = nearest(fresh.length ? fresh : candidates, target * SHARE[meal], used)
    if (dish) picks[meal] = dish
  }
  const left = target - sum(picks)
  if (left >= SNACK_FROM_KCAL) {
    const snack = nearest(dishesFor('snack', dishes, settings), left, used)
    if (snack) picks.snack = snack
  }
  raise(picks, MAIN_MEALS, floor, dishes, settings)
  // The biggest meals may still fall short: a snack makes up the rest.
  if (sum(picks) < floor && !picks.snack) {
    const snack = nearest(dishesFor('snack', dishes, settings), floor - sum(picks), used)
    if (snack) picks.snack = snack
  }
  return picks
}

export function planWeek(input: {
  startDate: string
  target: number
  floor: number
  dishes: Dish[]
  settings: DailyPlanSettings
}): WeekMenu {
  const used = new Map<string, number>()
  let previous: Picks = {}
  const days = Array.from({ length: 7 }, (_, i) => {
    previous = pickDay(input.target, input.floor, input.dishes, input.settings, used, previous)
    const meals: Partial<Record<MealType, string>> = {}
    for (const [meal, dish] of Object.entries(previous) as [MealType, Dish][]) {
      meals[meal] = dish.id
      used.set(dish.id, (used.get(dish.id) ?? 0) + 1)
    }
    return { date: addDays(input.startDate, i), meals }
  })
  return { startDate: input.startDate, source: 'rules', days, createdAt: new Date().toISOString() }
}

export function alternatives(input: {
  meal: MealType
  current: string
  target: number
  /** The day slot's limit after over-eating. */
  maxKcal?: number | null
  dishes: Dish[]
  settings: DailyPlanSettings
}): Dish[] {
  const { meal, current, target, maxKcal, dishes, settings } = input
  const aim = meal === 'snack' ? (dishes.find((d) => d.id === current)?.kcal ?? SNACK_FROM_KCAL) : target * SHARE[meal]
  return dishesFor(meal, dishes, settings)
    .filter((d) => d.id !== current && (maxKcal == null || d.kcal <= maxKcal))
    .sort((a, b) => Math.abs(a.kcal - aim) - Math.abs(b.kcal - aim) || a.id.localeCompare(b.id))
    .slice(0, 3)
}

export interface DaySlot {
  meal: MealType
  /** Suggested dish; null once eaten, or when nothing is allowed. */
  dish: Dish | null
  eaten: FoodEntry[]
  /** Swapped for a lighter dish because the user over-ate. */
  adjusted: boolean
  /** After over-eating, the heaviest dish that may be swapped in; null otherwise. */
  maxKcal: number | null
}

export interface DayView {
  slots: DaySlot[]
  eatenKcal: number
  /** How far eating plus what is still suggested passes the target after over-eating. */
  overBy: number
  belowFloor: boolean
}

/** One day as it stands now: nothing here is stored, so removing a Food Entry undoes its effects. */
export function dayView(input: {
  date: string
  menu: WeekMenu
  food: FoodEntry[]
  target: number
  floor: number
  dishes: Dish[]
  settings: DailyPlanSettings
}): DayView {
  const { date, menu, target, floor, dishes, settings } = input
  const food = input.food.filter((e) => e.date === date)
  const eaten = (meal: MealType) => food.filter((e) => e.meal === meal)
  const eatenKcal = food.reduce((total, e) => total + e.kcal, 0)
  const stored = menu.days.find((d) => d.date === date)?.meals ?? {}

  // The plan for the whole day: stored dishes, or a replacement where one is no longer allowed.
  const planned: Picks = {}
  for (const meal of [...MAIN_MEALS, 'snack'] as MealType[]) {
    const candidates = dishesFor(meal, dishes, settings)
    const kept = candidates.find((d) => d.id === stored[meal])
    if (kept) planned[meal] = kept
    else if (meal !== 'snack') {
      const taken = new Set([...Object.values(stored), ...Object.values(planned).map((d) => d.id)])
      const dish = nearest(candidates.filter((d) => !taken.has(d.id)), target * SHARE[meal])
      if (dish) planned[meal] = dish
    }
  }

  const left: Picks = { ...planned }
  for (const meal of Object.keys(left) as MealType[]) if (eaten(meal).length) delete left[meal]

  const plannedForEaten = sum(planned) - sum(left)
  const ateExtra = eatenKcal > plannedForEaten && eatenKcal + sum(left) > target
  const limits: Partial<Record<MealType, number>> = {}
  if (ateExtra) {
    const mains = MAIN_MEALS.filter((m) => left[m])
    const shares = mains.reduce((total, m) => total + SHARE[m], 0)
    for (const meal of mains) {
      const current = left[meal]!
      const budget = ((target - eatenKcal) * SHARE[meal]) / shares
      const lighter = dishesFor(meal, dishes, settings)
        .filter((d) => d.kcal < current.kcal && !mains.some((m) => m !== meal && left[m]?.id === d.id))
        .sort((a, b) => a.kcal - b.kcal || a.id.localeCompare(b.id))
      // A dish that already fits stays, so the user's own swap is not undone.
      if (current.kcal > budget) left[meal] = lighter.filter((d) => d.kcal <= budget).at(-1) ?? lighter[0] ?? current
      limits[meal] = Math.floor(budget)
    }
    if (left.snack && target - eatenKcal - (sum(left) - left.snack.kcal) < SNACK_FROM_KCAL) delete left.snack
    raise(left, mains, floor - eatenKcal, dishes, settings)
    for (const meal of mains) limits[meal] = Math.max(limits[meal]!, left[meal]!.kcal)
  }

  const slots = ([...MAIN_MEALS, 'snack'] as MealType[])
    .map((meal) => ({
      meal,
      dish: left[meal] ?? null,
      eaten: eaten(meal),
      adjusted: Boolean(left[meal] && left[meal]!.id !== planned[meal]?.id),
      maxKcal: limits[meal] ?? null,
    }))
    .filter((s) => s.meal !== 'snack' || s.dish || s.eaten.length)
  const total = eatenKcal + sum(left)
  return {
    slots,
    eatenKcal,
    overBy: Math.max(0, (ateExtra ? total : eatenKcal) - target),
    belowFloor: total < floor,
  }
}
