'use client'

/** "เพิ่มอาหารที่กิน" after a Quick Entry in a Food Category: Food Entries linked to that Food Expense. */
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FoodEntriesSection } from '@/components/nutrition/FoodEntriesSection'
import { foodInputsFromDrafts, newFoodDraft, type FoodDraft } from '@/lib/nutrition'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'
import { showQuickEntryToast } from './quickEntryToast'

export function QuickEntryFoodDialog() {
  const target = useQuickEntryStore((s) => s.foodTarget)
  const setTarget = useQuickEntryStore((s) => s.setFoodTarget)
  const history = useNutritionStore((s) => s.food)
  const [drafts, setDrafts] = useState<FoodDraft[]>([])

  // Start each time with one empty row to type into.
  useEffect(() => {
    if (target) setDrafts([newFoodDraft()])
  }, [target])

  // The date is set by the Food Expense (saveQuickEntry); any date here is replaced.
  const entries = foodInputsFromDrafts(drafts, '')

  function save() {
    const addFood = target?.saved.addFood
    if (!target || !addFood || entries.length === 0) return
    try {
      addFood(entries.map(({ date: _date, ...entry }) => entry))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'เพิ่มอาหารไม่สำเร็จ')
      setTarget(null)
      return
    }
    const kcal = entries.reduce((sum, e) => sum + e.kcal, 0)
    // The toast again, so "เลิกทำ" still covers the expense and this food.
    showQuickEntryToast(`${target.saved.message} · อาหาร ${entries.length} รายการ ${kcal.toLocaleString('th-TH')} kcal`, target.saved)
    setTarget(null)
  }

  /** Closed without adding food: bring back the toast so "เลิกทำ" is not lost. */
  function skip() {
    if (target) showQuickEntryToast(target.saved.message, target.saved)
    setTarget(null)
  }

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && skip()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>เพิ่มอาหารที่กิน{target ? ` (${target.categoryName})` : ''}</DialogTitle>
        </DialogHeader>
        <FoodEntriesSection value={drafts} onChange={setDrafts} history={history} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={skip}>ข้าม</Button>
          <Button type="button" disabled={entries.length === 0} onClick={save}>บันทึกอาหาร</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
