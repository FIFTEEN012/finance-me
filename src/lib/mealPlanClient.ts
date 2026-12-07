import type { DailyPlanSettings, Dish, FoodEntry, WeekMenu } from '@/types'
import { addDays } from './dates'
import { MAX_NAME_LENGTH, MAX_PLAN_DISHES, MAX_RECENT_NAMES } from './mealPlanAi'
import { allowedDishes, planWeek } from './mealRules'

const RECENT_DAYS = 14
const FALLBACK = 'จัดเมนูด้วยกฎของแอปแทน'

/** Asks AI for a week of dishes. Always answers with a week: the rules make it when AI cannot. */
export async function requestWeekMenu(input: {
  startDate: string
  target: number
  floor: number
  dishes: Dish[]
  settings: DailyPlanSettings
  food: FoodEntry[]
}): Promise<{ menu: WeekMenu; notice: string | null }> {
  const { food, ...plan } = input
  const allowed = allowedDishes(plan.dishes, plan.settings.avoid).slice(0, MAX_PLAN_DISHES)
  const since = addDays(plan.startDate, -RECENT_DAYS)
  const recent = [...new Set(food.filter((e) => e.date >= since).map((e) => e.name.slice(0, MAX_NAME_LENGTH)))]
  const fallback = (reason: string) => ({ menu: planWeek(plan), notice: `${reason} ${FALLBACK}` })

  try {
    const response = await fetch('/api/nutrition/meal-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate: plan.startDate,
        target: plan.target,
        floor: plan.floor,
        preference: plan.settings.preference,
        dishes: allowed.map(({ id, name, meals, source, kcal }) => ({
          id, name: name.slice(0, MAX_NAME_LENGTH), meals, source, kcal,
        })),
        recent: recent.slice(-MAX_RECENT_NAMES),
      }),
    })
    const result = (await response.json()) as { menu?: WeekMenu; error?: string }
    const ids = new Set(allowed.map((d) => d.id))
    const usable =
      response.ok &&
      result.menu?.days?.length === 7 &&
      result.menu.days.every((day) => Object.values(day.meals ?? {}).every((id) => ids.has(id)))
    if (!usable) return fallback(result.error ?? 'AI จัดเมนูไม่สำเร็จ')
    return { menu: result.menu!, notice: null }
  } catch {
    return fallback('เชื่อมต่อ AI ไม่ได้')
  }
}
