'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DailyPlanSettings, Dish, MealType, WeekMenu } from '@/types'

export type DishInput = Omit<Dish, 'id'>

interface DailyPlanStore {
  /** The user's own Dishes; the app's are in `lib/dishes`. */
  dishes: Dish[]
  settings: DailyPlanSettings
  /** The 7 days of picked Dishes, or null before the first plan. */
  menu: WeekMenu | null
  /** Returns the new Dish's id. */
  addDish: (input: DishInput) => string
  updateDish: (id: string, input: DishInput) => void
  deleteDish: (id: string) => void
  setSettings: (settings: DailyPlanSettings) => void
  setMenu: (menu: WeekMenu | null) => void
  swapDish: (date: string, meal: MealType, dishId: string) => void
}

export const useDailyPlanStore = create<DailyPlanStore>()(
  persist(
    (set) => ({
      dishes: [],
      settings: { avoid: [], preference: { breakfast: 'any', lunch: 'any', dinner: 'any' } },
      menu: null,
      addDish: (input) => {
        const id = crypto.randomUUID()
        set((s) => ({ dishes: [...s.dishes, { ...input, id }] }))
        return id
      },
      updateDish: (id, input) => set((s) => ({ dishes: s.dishes.map((d) => (d.id === id ? { ...input, id } : d)) })),
      deleteDish: (id) => set((s) => ({ dishes: s.dishes.filter((d) => d.id !== id) })),
      setSettings: (settings) => set({ settings }),
      setMenu: (menu) => set({ menu }),
      swapDish: (date, meal, dishId) =>
        set((s) => ({
          menu: s.menu && {
            ...s.menu,
            days: s.menu.days.map((d) => (d.date === date ? { ...d, meals: { ...d.meals, [meal]: dishId } } : d)),
          },
        })),
    }),
    { name: 'finance-daily-plan' }
  )
)
