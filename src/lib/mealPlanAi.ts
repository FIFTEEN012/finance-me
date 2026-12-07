import { z } from 'zod'
import type { DailyPlanSettings, Dish, MealType, WeekMenu } from '@/types'
import { isIsoDate } from './dates'
import { MAIN_MEALS, dishesFor, planWeek } from './mealRules'

export const MAX_PLAN_DISHES = 300
export const MAX_RECENT_NAMES = 60
export const MAX_NAME_LENGTH = 120
/** A day AI picked may pass the target by this factor before the rules replace it. */
const OVER_ALLOWANCE = 1.15

const preference = z.enum(['bought', 'home', 'any'])

/** What the server may be told: nothing from the health profile beyond the calorie numbers. */
export const mealPlanRequestSchema = z.object({
  startDate: z.string().refine(isIsoDate),
  target: z.number().min(800).max(10000),
  floor: z.number().min(800).max(2500),
  preference: z.object({ breakfast: preference, lunch: preference, dinner: preference }),
  dishes: z
    .array(z.object({
      id: z.string().min(1).max(100),
      name: z.string().min(1).max(MAX_NAME_LENGTH),
      meals: z.array(z.enum(['breakfast', 'lunch', 'dinner', 'snack'])),
      source: z.enum(['bought', 'home']),
      kcal: z.number().positive(),
    }))
    .max(MAX_PLAN_DISHES),
  recent: z.array(z.string().max(MAX_NAME_LENGTH)).max(MAX_RECENT_NAMES),
})
export type MealPlanRequest = z.infer<typeof mealPlanRequestSchema>

const meal = { type: 'string' }
export const mealPlanJsonSchema = {
  type: 'object',
  properties: {
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: { breakfast: meal, lunch: meal, dinner: meal, snack: meal },
        required: ['breakfast', 'lunch', 'dinner'],
      },
    },
  },
  required: ['days'],
}

export function mealPlanPrompt(request: MealPlanRequest): string {
  const { target, floor, preference, dishes, recent } = request
  return [
    'จัดเมนูอาหาร 7 วัน โดยเลือกจากรายการเมนูที่ให้เท่านั้น ตอบเป็นรหัส (id) ของเมนู ห้ามแต่งเมนูหรือตัวเลขเอง',
    `แคลอรีเป้าหมายต่อวัน ${target} (ห้ามต่ำกว่า ${floor}) แบ่งประมาณ เช้า 30% กลางวัน 40% เย็น 30% ใส่ snack เมื่อสามมื้อยังขาดตั้งแต่ 150`,
    `มื้อที่ระบุ bought ต้องเป็นเมนูซื้อ home ต้องเป็นเมนูทำเอง: ${JSON.stringify(preference)}`,
    'ให้หลากหลาย ไม่ซ้ำกับวันก่อนหน้า และสลับจากที่กินบ่อยช่วงนี้',
    `กินใน 14 วันล่าสุด: ${JSON.stringify(recent)}`,
    `เมนู: ${JSON.stringify(dishes)}`,
  ].join('\n')
}

function answeredDays(text: string): Record<string, unknown>[] {
  try {
    const { days } = JSON.parse(text) as { days?: unknown }
    return Array.isArray(days) ? days : []
  } catch {
    return []
  }
}

/** Turns whatever AI answered into a valid week: bad slots and bad days come from the rules. */
export function checkMenuAnswer(text: string, request: MealPlanRequest): WeekMenu {
  const { startDate, target, floor } = request
  const settings: DailyPlanSettings = { avoid: [], preference: request.preference }
  const dishes: Dish[] = request.dishes.map((d) => ({ ...d, proteinG: 0, carbsG: 0, fatG: 0, tags: [] }))
  const rules = planWeek({ startDate, target, floor, dishes, settings })
  const kcal = new Map(dishes.map((d) => [d.id, d.kcal]))
  const allowed = (m: MealType) => new Set(dishesFor(m, dishes, settings).map((d) => d.id))
  const answer = answeredDays(text)

  let fromAi = false
  const days = rules.days.map((fallback, i) => {
    const picked = answer[i]
    if (!picked || typeof picked !== 'object') return fallback
    const meals: Partial<Record<MealType, string>> = {}
    const taken = new Set<string>()
    let used = 0
    for (const m of [...MAIN_MEALS, 'snack'] as MealType[]) {
      const id = picked[m]
      const ok = typeof id === 'string' && allowed(m).has(id) && !taken.has(id)
      const chosen = ok ? id : m === 'snack' ? undefined : fallback.meals[m]
      if (!chosen) continue
      meals[m] = chosen
      taken.add(chosen)
      if (ok) used++
    }
    const total = Object.values(meals).reduce((sum, id) => sum + (kcal.get(id) ?? 0), 0)
    if (!used || total < floor || total > target * OVER_ALLOWANCE) return fallback
    fromAi = true
    return { date: fallback.date, meals }
  })
  return { ...rules, source: fromAi ? 'ai' : 'rules', days }
}
