'use client'

/** Saving from the Health Tab: each save can be undone from its toast. */
import type { QuickEntryUndone } from '@/lib/saveQuickEntry'
import { useNutritionStore, type ExerciseInput, type FoodInput } from '@/store/useNutritionStore'
import { useSupplyStore, type SupplyInput } from '@/store/useSupplyStore'

export interface HealthSaved {
  message: string
  /** "เลิกทำ": deletes the saved record, or says so when it is already gone. */
  undo: () => QuickEntryUndone
}

const count = (n: number) => n.toLocaleString('th-TH')

function saved(message: string, exists: () => boolean, remove: () => void): HealthSaved {
  return {
    message,
    undo: () => {
      if (!exists()) return { undone: false, message: 'รายการนี้ถูกลบไปแล้ว' }
      remove()
      return { undone: true, message: 'ยกเลิกรายการแล้ว' }
    },
  }
}

export function saveHealthFood(input: FoodInput): HealthSaved {
  const id = useNutritionStore.getState().addFood(input)
  return saved(
    `บันทึกอาหาร ${input.name} ${count(input.kcal)} kcal แล้ว`,
    () => useNutritionStore.getState().food.some((e) => e.id === id),
    () => useNutritionStore.getState().deleteFood(id),
  )
}

export function saveHealthWater(date: string, ml: number): HealthSaved {
  const id = useNutritionStore.getState().addWater(date, ml)
  return saved(
    `ดื่มน้ำ ${count(ml)} มล. แล้ว`,
    () => useNutritionStore.getState().water.some((e) => e.id === id),
    () => useNutritionStore.getState().deleteWater(id),
  )
}

export function saveHealthWorkout(input: ExerciseInput): HealthSaved {
  const id = useNutritionStore.getState().addExercise(input)
  return saved(
    `บันทึก ${input.name} ${count(input.minutes)} นาที แล้ว`,
    () => useNutritionStore.getState().exercise.some((e) => e.id === id),
    () => useNutritionStore.getState().deleteExercise(id),
  )
}

export function saveHealthSupply(input: SupplyInput): HealthSaved {
  const id = useSupplyStore.getState().addItem(input)
  return saved(
    `เพิ่มของใช้ ${input.name} แล้ว`,
    () => useSupplyStore.getState().items.some((e) => e.id === id),
    () => useSupplyStore.getState().deleteItem(id),
  )
}
