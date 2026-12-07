import { describe, expect, it } from 'vitest'
import type { DailyPlanSettings, Dish, FoodEntry, MealType, WeekMenu } from '@/types'
import { LIBRARY } from './dishes/library'
import { alternatives, allowedDishes, dayView, planWeek } from './mealRules'

const DAY = '2026-12-07'
const settings = (over: Partial<DailyPlanSettings> = {}): DailyPlanSettings => ({
  avoid: [], preference: { breakfast: 'any', lunch: 'any', dinner: 'any' }, ...over,
})
const dish = (id: string, kcal: number, meals: MealType[], over: Partial<Dish> = {}): Dish => ({
  id, name: id, meals, source: 'bought', kcal, proteinG: 0, carbsG: 0, fatG: 0, tags: [], ...over,
})
const MAINS: MealType[] = ['breakfast', 'lunch', 'dinner']
const SMALL = [
  dish('b450', 450, ['breakfast']), dish('b600', 600, ['breakfast']), dish('b300', 300, ['breakfast']),
  dish('l600', 600, ['lunch']), dish('l800', 800, ['lunch']), dish('l300', 300, ['lunch']),
  dish('d450', 450, ['dinner']), dish('d700', 700, ['dinner']), dish('d260', 260, ['dinner']),
  dish('s150', 150, ['snack']),
]
const kcalOf = (dishes: Dish[], id: string | undefined) => dishes.find((d) => d.id === id)?.kcal ?? 0
const dayTotal = (dishes: Dish[], menu: WeekMenu, i: number) =>
  Object.values(menu.days[i].meals).reduce((sum, id) => sum + kcalOf(dishes, id), 0)
const week = (over: Partial<Parameters<typeof planWeek>[0]> = {}) =>
  planWeek({ startDate: DAY, target: 1500, floor: 1500, dishes: LIBRARY, settings: settings(), ...over })
const ate = (meal: MealType, kcal: number, dishId?: string): FoodEntry =>
  ({ id: `${meal}-${kcal}`, date: DAY, meal, name: meal, kcal, dishId, createdAt: '' })
const stored: WeekMenu = {
  startDate: DAY, source: 'rules', createdAt: '',
  days: [{ date: DAY, meals: { breakfast: 'b450', lunch: 'l600', dinner: 'd450' } }],
}
const view = (food: FoodEntry[], over: Partial<Parameters<typeof dayView>[0]> = {}) =>
  dayView({ date: DAY, menu: stored, food, target: 1500, floor: 1200, dishes: SMALL, settings: settings(), ...over })
const slot = (v: ReturnType<typeof dayView>, meal: MealType) => v.slots.find((s) => s.meal === meal)

describe('planWeek', () => {
  it('picks 7 days from the start date', () => {
    const menu = week()
    expect(menu.source).toBe('rules')
    expect(menu.days.map((d) => d.date)).toEqual(
      ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  })

  it('never picks an avoided tag and keeps each meal to its preference', () => {
    const s = settings({ avoid: ['seafood', 'pork'], preference: { breakfast: 'home', lunch: 'bought', dinner: 'any' } })
    for (const day of week({ settings: s }).days) {
      for (const [meal, id] of Object.entries(day.meals)) {
        const d = LIBRARY.find((x) => x.id === id)!
        expect(d.tags).not.toContain('seafood')
        expect(d.tags).not.toContain('pork')
        if (meal === 'breakfast') expect(d.source).toBe('home')
        if (meal === 'lunch') expect(d.source).toBe('bought')
      }
    }
  })

  it('takes the dish nearest each meal share', () => {
    const menu = week({ dishes: SMALL, target: 1500, floor: 1200 })
    expect(menu.days[0].meals).toEqual({ breakfast: 'b450', lunch: 'l600', dinner: 'd450' })
  })

  it("does not repeat the previous day's dish, or one dish twice in a day", () => {
    const { days } = week({ target: 1900 })
    days.forEach((day, i) => {
      const ids = Object.values(day.meals)
      expect(new Set(ids).size).toBe(ids.length)
      if (i > 0) for (const m of MAINS) expect(day.meals[m]).not.toBe(days[i - 1].meals[m])
    })
  })

  it.each([1200, 1500, 2200])('plans at least the floor of %i on every day', (floor) => {
    const menu = week({ target: floor, floor })
    menu.days.forEach((_, i) => expect(dayTotal(LIBRARY, menu, i)).toBeGreaterThanOrEqual(floor))
  })

  it('offers a snack only when 150 kcal or more remain', () => {
    expect(week({ dishes: SMALL, target: 1649, floor: 1200 }).days[0].meals.snack).toBeUndefined()
    expect(week({ dishes: SMALL, target: 1650, floor: 1200 }).days[0].meals.snack).toBe('s150')
  })

  it('leaves a slot empty rather than break a restriction', () => {
    const dishes = [dish('b', 400, ['breakfast'], { tags: ['egg'] }), dish('l', 600, ['lunch'])]
    const [day] = week({ dishes, settings: settings({ avoid: ['egg'] }) }).days
    expect(day.meals).toEqual({ lunch: 'l' })
  })
})

describe('alternatives', () => {
  it('gives up to 3 allowed dishes nearest the share, without the current one', () => {
    const got = alternatives({ meal: 'breakfast', current: 'b450', target: 1500, dishes: SMALL, settings: settings() })
    expect(got.map((d) => d.id)).toEqual(['b300', 'b600'])
    expect(allowedDishes(LIBRARY, ['egg']).every((d) => !d.tags.includes('egg'))).toBe(true)
  })
})

describe('dayView', () => {
  it('shows the stored dishes before anything is eaten', () => {
    const v = view([])
    expect(MAINS.map((m) => slot(v, m)?.dish?.id)).toEqual(['b450', 'l600', 'd450'])
    expect(v).toMatchObject({ eatenKcal: 0, overBy: 0, belowFloor: false })
  })

  it('counts a meal with any Food Entry as eaten and suggests nothing for it', () => {
    const v = view([ate('breakfast', 420)])
    expect(slot(v, 'breakfast')).toMatchObject({ dish: null, adjusted: false })
    expect(slot(v, 'breakfast')?.eaten).toHaveLength(1)
    expect(v.eatenKcal).toBe(420)
  })

  it('does not adjust when the user ate what was planned', () => {
    const v = view([ate('breakfast', 450, 'b450')], { target: 1400 })
    expect(slot(v, 'lunch')?.dish?.id).toBe('l600')
  })

  it('lightens the meals left after over-eating, keeping each at 250 or more', () => {
    const v = view([ate('breakfast', 900)])
    expect(slot(v, 'lunch')).toMatchObject({ adjusted: true, dish: { id: 'l300' } })
    expect(slot(v, 'dinner')).toMatchObject({ adjusted: true, dish: { id: 'd260' } })
    expect(v.overBy).toBe(0)
  })

  it('says how much is still over when the meals cannot get lighter', () => {
    const v = view([ate('breakfast', 1400)])
    expect(slot(v, 'lunch')?.dish?.id).toBe('l300')
    expect(slot(v, 'dinner')?.dish?.id).toBe('d260')
    expect(v.overBy).toBe(1400 + 300 + 260 - 1500)
  })

  it('goes back to the stored dishes once the extra entry is gone', () => {
    expect(slot(view([]), 'lunch')).toMatchObject({ adjusted: false, dish: { id: 'l600' } })
  })

  it('does not lighten two meals into the same dish', () => {
    const dishes = [...SMALL, dish('soup', 270, ['lunch', 'dinner']), dish('d300', 300, ['dinner'])]
      .filter((d) => d.id !== 'l300' && d.id !== 'd260')
    const v = view([ate('breakfast', 900)], { dishes })
    expect(slot(v, 'lunch')?.dish?.id).not.toBe(slot(v, 'dinner')?.dish?.id)
  })

  it('keeps a dish the user picked when it fits what is left after over-eating', () => {
    const dishes = [...SMALL, dish('l500', 500, ['lunch'])]
    const menu = { ...stored, days: [{ date: DAY, meals: { ...stored.days[0].meals, lunch: 'l500' } }] }
    const v = view([ate('breakfast', 600)], { dishes, menu })
    expect(slot(v, 'lunch')).toMatchObject({ adjusted: false, dish: { id: 'l500' } })
    expect(slot(v, 'dinner')?.dish?.id).toBe('d260')
  })

  it('limits what may be swapped in once the user has over-eaten', () => {
    expect(slot(view([]), 'lunch')?.maxKcal).toBeNull()
    const limit = slot(view([ate('breakfast', 900)]), 'lunch')!.maxKcal!
    expect(limit).toBe(342)
    const dishes = [...SMALL, dish('l340', 340, ['lunch'])]
    const got = alternatives({ meal: 'lunch', current: 'l300', target: 1500, maxKcal: limit, dishes, settings: settings() })
    expect(got.map((d) => d.id)).toEqual(['l340'])
  })

  it('does not lighten the day below the floor', () => {
    const v = view([ate('breakfast', 900)], { floor: 1500 })
    const planned = v.eatenKcal + v.slots.reduce((sum, s) => sum + (s.dish?.kcal ?? 0), 0)
    expect(planned).toBeGreaterThanOrEqual(1500)
  })

  it('replaces a stored dish that is now avoided or no longer exists', () => {
    const dishes = SMALL.map((d) => (d.id === 'b450' ? { ...d, tags: ['egg' as const] } : d)).filter((d) => d.id !== 'l600')
    const v = view([], { dishes, settings: settings({ avoid: ['egg'] }) })
    expect(['b300', 'b600']).toContain(slot(v, 'breakfast')?.dish?.id)
    expect(['l300', 'l800']).toContain(slot(v, 'lunch')?.dish?.id)
  })

  it('does not replace two missing dishes with the same one', () => {
    const dishes = [...SMALL.filter((d) => d.id !== 'l600' && d.id !== 'd450'), dish('any500', 500, ['lunch', 'dinner'])]
    const v = view([], { dishes })
    expect(slot(v, 'lunch')?.dish?.id).toBe('any500')
    expect(slot(v, 'dinner')?.dish?.id).not.toBe('any500')
  })

  it('has no dish for a slot nothing is allowed in', () => {
    const v = view([], { dishes: SMALL.filter((d) => !d.meals.includes('dinner')) })
    expect(slot(v, 'dinner')?.dish).toBeNull()
  })

  it('reports a day that cannot reach the floor', () => {
    expect(view([], { dishes: [dish('b', 300, ['breakfast'])] }).belowFloor).toBe(true)
  })
})
