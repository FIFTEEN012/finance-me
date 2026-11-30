'use client'

/**
 * The one toast Quick Entry shows. It always uses the same id, so a new save
 * replaces the previous toast instead of stacking: "เลิกทำ" can only ever
 * reach the latest Quick Entry.
 */
import { toast } from 'sonner'

import type { QuickEntrySaved } from '@/lib/saveQuickEntry'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'

export const QUICK_ENTRY_TOAST_ID = 'quick-entry'

/**
 * Shows `message` with "เลิกทำ" for `saved` (the expense and any food added to
 * it). Pass `foodFor` (the category name) to also offer "เพิ่มอาหารที่กิน".
 */
export function showQuickEntryToast(message: string, saved: QuickEntrySaved, foodFor?: string) {
  const addFood = foodFor ? saved.addFood : undefined
  toast.success(message, {
    id: QUICK_ENTRY_TOAST_ID,
    duration: addFood ? 10_000 : 6_000,
    action: {
      label: 'เลิกทำ',
      onClick: (event) => {
        // Keep this toast and turn it into the confirmation.
        event.preventDefault()
        const result = saved.undo()
        const show = result.undone ? toast.success : toast.error
        show(result.message, { id: QUICK_ENTRY_TOAST_ID, duration: 3_000, action: undefined, cancel: undefined })
      },
    },
    cancel: addFood && foodFor
      ? { label: 'เพิ่มอาหารที่กิน', onClick: () => useQuickEntryStore.getState().setFoodTarget({ categoryName: foodFor, saved }) }
      : undefined,
  })
}
