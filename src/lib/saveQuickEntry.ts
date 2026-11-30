'use client'

import { isFoodCategory } from '@/lib/foodCategory'
import { buildQuickEntryTransaction, type QuickEntryDraft } from '@/lib/quickEntry'
import { saveNewTransaction } from '@/lib/saveTransaction'
import { formatCurrency } from '@/lib/utils'
import { useNutritionStore, type FoodInput } from '@/store/useNutritionStore'
import { useTransactionStore } from '@/store/useTransactionStore'

/** A Food Entry added after a Quick Entry: it takes the Food Expense's date. */
export type QuickEntryFood = Omit<FoodInput, 'date'>

/** What "เลิกทำ" did, with the message to confirm it. */
export interface QuickEntryUndone {
  undone: boolean
  message: string
}

const GONE = 'รายการนี้ถูกลบไปแล้ว'

/** A saved Quick Entry, with what the "saved" toast offers. */
export interface QuickEntrySaved {
  /** Id of the new transaction. */
  id: string
  /** "บันทึก <category> ฿<amount> แล้ว" */
  message: string
  /**
   * "เลิกทำ": deletes the transaction and the Food Entries added to it through
   * addFood (other linked entries are only unlinked, as with any delete).
   * Says so instead when the transaction is already gone.
   */
  undo: () => QuickEntryUndone
  /**
   * "เพิ่มอาหารที่กิน", only for a Food Category: adds Food Entries linked to
   * this Food Expense, on its date. Returns their ids. Throws, in Thai, once
   * the Food Expense is gone.
   */
  addFood?: (food: QuickEntryFood[]) => string[]
}

const exists = (id: string) => useTransactionStore.getState().transactions.some((t) => t.id === id)

/**
 * Saves a Quick Entry as a new transaction on this device, the same way the
 * expense form does; the sync engine uploads it whenever the device is online.
 * Throws, in Thai, when there is nothing savable yet.
 */
export function saveQuickEntry(draft: QuickEntryDraft): QuickEntrySaved {
  const input = buildQuickEntryTransaction(draft)
  if (!input || !draft.category) throw new Error(draft.category ? 'จำนวนเงินต้องมากกว่า 0' : 'กรุณาเลือกหมวดหมู่')
  const { id } = saveNewTransaction(input)
  const addedFood: string[] = []
  return {
    id,
    message: `บันทึก ${draft.category.name} ${formatCurrency(input.amount)} แล้ว`,
    undo: () => {
      if (!exists(id)) return { undone: false, message: GONE }
      const nutrition = useNutritionStore.getState()
      addedFood.forEach((foodId) => nutrition.deleteFood(foodId))
      useTransactionStore.getState().deleteTransaction(id)
      return { undone: true, message: 'ยกเลิกรายการแล้ว' }
    },
    addFood: isFoodCategory(draft.category)
      ? (food) => {
          if (!exists(id)) throw new Error(GONE)
          const ids = useNutritionStore.getState().addFoodForExpense(id, food.map((f) => ({ ...f, date: input.date })))
          addedFood.push(...ids)
          return ids
        }
      : undefined,
  }
}
