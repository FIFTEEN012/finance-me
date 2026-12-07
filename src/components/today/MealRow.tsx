'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { toast } from 'sonner'

import { FoodPhotoButton } from '@/components/nutrition/FoodPhotoButton'
import { Button } from '@/components/ui/button'
import { alternatives, type DaySlot } from '@/lib/mealRules'
import { MEALS } from '@/lib/nutrition'
import { eatDish, undoDish } from '@/lib/todayActions'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import { useNutritionStore, type FoodInput } from '@/store/useNutritionStore'
import type { Dish } from '@/types'

interface Props {
  date: string
  slot: DaySlot
  /** The day's calorie target, for picking replacements. */
  target: number
  dishes: Dish[]
}

const n = (value: number) => Math.round(value).toLocaleString('th-TH')
const SOURCE = { bought: 'ซื้อ', home: 'ทำเอง' }

/** One meal of the Daily Plan: what is suggested, or what was eaten. */
export function MealRow({ date, slot, target, dishes }: Props) {
  const { meal, dish, eaten, adjusted, maxKcal } = slot
  const settings = useDailyPlanStore((s) => s.settings)
  const swapDish = useDailyPlanStore((s) => s.swapDish)
  const [choosing, setChoosing] = useState(false)
  const label = MEALS.find((m) => m.value === meal)!.label
  const choices = choosing && dish
    ? alternatives({ meal, current: dish.id, target, maxKcal, dishes, settings })
    : []

  const savePhoto = (entries: FoodInput[]) => {
    const { addFood, deleteFood } = useNutritionStore.getState()
    const ids = entries.map((entry) => addFood(entry))
    toast.success(`บันทึก ${entries.length} รายการแล้ว`, {
      action: { label: 'ยกเลิก', onClick: () => ids.forEach((id) => deleteFood(id)) },
    })
  }

  const photo = <FoodPhotoButton size="sm" date={date} defaultMeal={meal} onSave={savePhoto} />

  return (
    <li className="space-y-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{label}</p>
        {adjusted && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            ปรับแล้ว
          </span>
        )}
      </div>

      {eaten.length > 0 ? (
        <>
          <ul className="space-y-1">
            {eaten.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                <span className="min-w-0 flex-1 break-words">{entry.name}</span>
                <span className="num shrink-0 tabular-nums">{n(entry.kcal)} kcal</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            {eaten.some((entry) => entry.dishId) && (
              <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => undoDish(date, meal)}>
                ยกเลิกที่ติ๊ก
              </Button>
            )}
            {photo}
          </div>
        </>
      ) : dish ? (
        <>
          <div className="flex items-start justify-between gap-2 text-sm">
            <p className="min-w-0 break-words text-slate-800 dark:text-slate-100">
              {dish.name} <span className="text-xs text-slate-500 dark:text-slate-400">· {SOURCE[dish.source]}</span>
            </p>
            <p className="num shrink-0 tabular-nums text-slate-600 dark:text-slate-300">{n(dish.kcal)} kcal</p>
          </div>
          {dish.ingredients && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {dish.ingredients.map((i) => `${i.name} ${n(i.grams)} ก.`).join(' · ')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={() => eatDish(date, meal, dish)}>กินแล้ว</Button>
            <Button type="button" variant="outline" size="sm" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
              เปลี่ยน
            </Button>
            {photo}
          </div>
          {choosing && (
            <ul className="space-y-1" aria-label={`เมนูอื่นสำหรับ${label}`}>
              {choices.length === 0 && (
                <li className="text-xs text-slate-500 dark:text-slate-400">ไม่มีเมนูอื่นที่เข้ากับตอนนี้</li>
              )}
              {choices.map((choice) => (
                <li key={choice.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    onClick={() => { swapDish(date, meal, choice.id); setChoosing(false) }}
                  >
                    <span className="min-w-0 break-words text-slate-800 dark:text-slate-100">{choice.name}</span>
                    <span className="num shrink-0 tabular-nums text-slate-500 dark:text-slate-400">{n(choice.kcal)} kcal</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400">ไม่มีเมนูที่ตรงกับการตั้งค่า</p>
          {photo}
        </>
      )}
    </li>
  )
}
