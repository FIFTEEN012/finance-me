'use client'

/**
 * The one toast Quick Entry shows. It always uses the same id, so a new save
 * replaces the previous toast instead of stacking: "เลิกทำ" can only ever
 * reach the latest Quick Entry.
 */
import { toast } from 'sonner'

import type { QuickEntrySaved, QuickEntryUndone } from '@/lib/saveQuickEntry'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'

export const QUICK_ENTRY_TOAST_ID = 'quick-entry'

/**
 * Shows `message` with "เลิกทำ" for `saved` (the expense and any food added to
 * it). Pass `foodFor` (the category name) to also offer "เพิ่มอาหารที่กิน".
 */
export function showQuickEntryToast(message: string, saved: QuickEntrySaved, foodFor?: string) {
  const addFood = foodFor ? saved.addFood : undefined
  showUndoToast(
    message,
    saved.undo,
    addFood && foodFor
      ? { label: 'เพิ่มอาหารที่กิน', onClick: () => useQuickEntryStore.getState().setFoodTarget({ categoryName: foodFor, saved }) }
      : undefined,
  )
}

/** The same toast for anything saved from Quick Entry, with an optional second action. */
export function showUndoToast(message: string, undo: () => QuickEntryUndone, extra?: { label: string; onClick: () => void }) {
  toast.success(message, {
    id: QUICK_ENTRY_TOAST_ID,
    duration: extra ? 10_000 : 6_000,
    action: {
      label: 'เลิกทำ',
      onClick: (event) => {
        // Keep this toast and turn it into the confirmation.
        event.preventDefault()
        const result = undo()
        const show = result.undone ? toast.success : toast.error
        show(result.message, { id: QUICK_ENTRY_TOAST_ID, duration: 3_000, action: undefined, cancel: undefined })
      },
    },
    cancel: extra,
  })
}
