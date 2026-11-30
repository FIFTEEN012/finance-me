'use client'

import { isFoodCategory } from '@/lib/foodCategory'
import { buildQuickEntryTransaction, type QuickEntryDraft } from '@/lib/quickEntry'
import { saveNewTransaction } from '@/lib/saveTransaction'
import { useNutritionStore, type FoodInput } from '@/store/useNutritionStore'
import { useTransactionStore } from '@/store/useTransactionStore'

/** A Food Entry added after a Quick Entry: it takes the Food Expense's date. */
export type QuickEntryFood = Omit<FoodInput, 'date'>

/** A saved Quick Entry, with what the "saved" toast offers. */
export interface QuickEntrySaved {
  /** Id of the new transaction. */
  id: string
  /** "บันทึก <category> ฿<amount> แล้ว" */
  message: string
  /** "เลิกทำ": deletes the transaction (synced like any delete). */
  undo: () => void
  /**
   * "เพิ่มอาหารที่กิน", only for a Food Category: adds Food Entries linked to
   * this Food Expense, on its date. Returns their ids.
   */
  addFood?: (food: QuickEntryFood[]) => string[]
}

function baht(amount: number): string {
  const decimals = Number.isInteger(amount) ? 0 : 2
  return `฿${amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: 2 })}`
}

/**
 * Saves a Quick Entry as a new transaction on this device, the same way the
 * expense form does; the sync engine uploads it whenever the device is online.
 * Throws, in Thai, when there is nothing savable yet.
 */
export function saveQuickEntry(draft: QuickEntryDraft): QuickEntrySaved {
  const input = buildQuickEntryTransaction(draft)
  if (!input || !draft.category) throw new Error(draft.category ? 'จำนวนเงินต้องมากกว่า 0' : 'กรุณาเลือกหมวดหมู่')
  const { id } = saveNewTransaction(input)
  return {
    id,
    message: `บันทึก ${draft.category.name} ${baht(input.amount)} แล้ว`,
    undo: () => {
      if (useTransactionStore.getState().transactions.some((t) => t.id === id)) {
        useTransactionStore.getState().deleteTransaction(id)
      }
    },
    addFood: isFoodCategory(draft.category)
      ? (food) => useNutritionStore.getState().addFoodForExpense(id, food.map((f) => ({ ...f, date: input.date })))
      : undefined,
  }
}
