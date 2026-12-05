'use client'

/** The forms the Health Tab opens over the current page; they record for today. */
import { useMemo } from 'react'
import { toast } from 'sonner'

import { WaterAmountDialog } from '@/components/nutrition/AmountDialogs'
import { ExerciseForm } from '@/components/nutrition/ExerciseForm'
import { FoodForm } from '@/components/nutrition/FoodForm'
import { SupplyForm } from '@/components/supplies/SupplyForm'
import { FALLBACK_WEIGHT_KG } from '@/lib/fitness'
import { todayKey } from '@/lib/recurring'
import { saveHealthFood, saveHealthSupply, saveHealthWater, saveHealthWorkout, type HealthSaved } from '@/lib/saveHealthRecord'
import { productNames } from '@/lib/supplies'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'
import { useSupplyStore } from '@/store/useSupplyStore'
import { showUndoToast } from './quickEntryToast'

export function QuickEntryHealthDialogs() {
  const form = useQuickEntryStore((s) => s.healthForm)
  const setForm = useQuickEntryStore((s) => s.setHealthForm)
  const history = useNutritionStore((s) => s.food)
  const weightKg = useNutritionStore((s) => s.profile?.weightKg ?? null)
  const supplies = useSupplyStore((s) => s.items)
  const knownNames = useMemo(() => productNames(supplies), [supplies])
  const date = todayKey()

  const onOpenChange = (open: boolean) => { if (!open) setForm(null) }

  function done(save: () => HealthSaved) {
    setForm(null)
    try {
      const result = save()
      showUndoToast(result.message, result.undo)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ')
    }
  }

  return (
    <>
      <FoodForm open={form === 'food'} onOpenChange={onOpenChange} date={date} editing={null} history={history} onSubmit={(input) => done(() => saveHealthFood(input))} />
      <WaterAmountDialog open={form === 'water'} onOpenChange={onOpenChange} onConfirm={(ml) => done(() => saveHealthWater(date, ml))} />
      <ExerciseForm
        open={form === 'workout'}
        onOpenChange={onOpenChange}
        date={date}
        editing={null}
        weightKg={weightKg}
        fallbackWeightKg={FALLBACK_WEIGHT_KG}
        onSubmit={(input) => done(() => saveHealthWorkout(input))}
      />
      <SupplyForm open={form === 'supply'} onOpenChange={onOpenChange} editing={null} knownNames={knownNames} onSubmit={(input) => done(() => saveHealthSupply(input))} />
    </>
  )
}
