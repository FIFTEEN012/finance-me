'use client'

/**
 * The one toast Quick Entry shows. It always uses the same id, so a new save
 * replaces the previous toast instead of stacking: "เลิกทำ" can only ever
 * reach the latest Quick Entry.
 */
import { createElement, type ReactNode } from 'react'
import { toast } from 'sonner'

import type { QuickEntrySaved, QuickEntryUndone } from '@/lib/saveQuickEntry'
import type { SupplyExpenseOffer } from '@/lib/supplyExpense'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'

export const QUICK_ENTRY_TOAST_ID = 'quick-entry'

const SUPPLY_LABEL = 'เพิ่มของใช้'

interface ToastOffer {
  label: string
  onClick: () => void
}

/**
 * Opens the Supply form for a Supply Expense. `confirm` shows the confirmation
 * again once the form closes, naming the Supply added, so it can offer another.
 */
function openSupplyForm(offer: SupplyExpenseOffer, confirm: (added?: string) => void) {
  try {
    useQuickEntryStore.getState().setSupplyTarget({ offer, initial: offer.defaults(), confirm })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'เพิ่มของใช้ไม่สำเร็จ')
  }
}

/** Only the latest Supply is named, so the message does not grow with each one. */
const withSupply = (message: string, added?: string) => (added ? `${message} · เพิ่ม ${added} แล้ว` : message)

/**
 * Shows `message` with "เลิกทำ" for `saved` (the expense and what was added to
 * it). A Supply Expense also offers "เพิ่มของใช้"; pass `foodFor` (the category
 * name) to offer "เพิ่มอาหารที่กิน" too. `added` names the Supply just added.
 */
export function showQuickEntryToast(message: string, saved: QuickEntrySaved, foodFor?: string, added?: string) {
  const offers: ToastOffer[] = []
  if (saved.addFood && foodFor) {
    offers.push({ label: 'เพิ่มอาหารที่กิน', onClick: () => useQuickEntryStore.getState().setFoodTarget({ categoryName: foodFor, saved }) })
  }
  const { supply } = saved
  if (supply) {
    offers.push({
      label: SUPPLY_LABEL,
      onClick: () => openSupplyForm(supply, (name) => showQuickEntryToast(message, saved, foodFor, name ?? added)),
    })
  }
  showUndoToast(withSupply(message, added), saved.undo, ...offers)
}

/**
 * The same toast for anything saved from Quick Entry, with up to two offers:
 * the first as a button beside "เลิกทำ", the second under the message (a toast
 * has room for only two buttons; a category can be both food and supplies).
 */
export function showUndoToast(message: string, undo: () => QuickEntryUndone, extra?: ToastOffer, second?: ToastOffer) {
  const description: ReactNode = second
    ? createElement(
        'button',
        {
          type: 'button',
          className: 'mt-1 font-bold underline underline-offset-2',
          onClick: () => {
            toast.dismiss(QUICK_ENTRY_TOAST_ID)
            second.onClick()
          },
        },
        second.label,
      )
    : undefined
  toast.success(message, {
    id: QUICK_ENTRY_TOAST_ID,
    duration: extra ? 10_000 : 6_000,
    description,
    action: {
      label: 'เลิกทำ',
      onClick: (event) => {
        // Keep this toast and turn it into the confirmation.
        event.preventDefault()
        const result = undo()
        const show = result.undone ? toast.success : toast.error
        show(result.message, { id: QUICK_ENTRY_TOAST_ID, duration: 3_000, action: undefined, cancel: undefined, description: undefined })
      },
    },
    cancel: extra,
  })
}
