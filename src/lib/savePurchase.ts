'use client'

import type { Category, RememberedItem } from '@/types'
import { rowAmount, rowError, unitPriceOf, type PurchaseRow } from '@/lib/purchaseDraft'
import type { QuickEntryUndone } from '@/lib/saveQuickEntry'
import { assertSavableTransaction, saveNewTransaction, type TransactionInput } from '@/lib/saveTransaction'
import { guessShape, productKey } from '@/lib/supplies'
import { useRememberedItemStore } from '@/store/useRememberedItemStore'
import { useSupplyStore } from '@/store/useSupplyStore'
import { useTransactionStore } from '@/store/useTransactionStore'

const expenseOf = (row: PurchaseRow, date: string): TransactionInput => ({
  type: 'EXPENSE',
  categoryId: row.categoryId,
  amount: rowAmount(row)!,
  description: row.quantity > 1 ? `${row.name.trim()} ×${row.quantity}` : row.name.trim(),
  date,
})

const rememberedBy = (id: string) => useRememberedItemStore.getState().items.find((i) => i.id === id)

/**
 * Saves the included rows of a Purchase Draft: one expense each, one Supply per
 * unit when tracked, and the Remembered Items. All or nothing: throws, in Thai,
 * before saving when any row cannot be saved.
 */
export function savePurchase(
  rows: PurchaseRow[],
  date: string,
  categories: Category[],
): { message: string; undo: () => QuickEntryUndone } {
  const chosen = rows.filter((row) => row.included)
  if (chosen.length === 0) throw new Error('ยังไม่ได้เลือกรายการ')
  for (const row of chosen) {
    const error = rowError(row, categories)
    if (error) throw new Error(`${row.name.trim() || 'รายการหนึ่ง'}: ${error}`)
    assertSavableTransaction(expenseOf(row, date))
  }

  const expenseIds: string[] = []
  const supplyIds: string[] = []
  const previous = new Map<string, RememberedItem | undefined>()
  for (const row of chosen) {
    const { id } = saveNewTransaction(expenseOf(row, date))
    expenseIds.push(id)
    const name = row.name.trim()
    const price = unitPriceOf(row)!
    if (row.trackSupply) {
      for (let unit = 0; unit < row.quantity; unit++) {
        supplyIds.push(
          useSupplyStore.getState().addItemForExpense(id, { name, startDate: date, price, shape: guessShape(name) }),
        )
      }
    }
    const key = productKey(name)
    if (!previous.has(key)) previous.set(key, rememberedBy(key))
    useRememberedItemStore.getState().remember({ name, unitPrice: price, categoryId: row.categoryId, trackSupply: row.trackSupply })
  }
  const written = [...previous.keys()].map((key) => rememberedBy(key)!)

  return {
    message: `บันทึกของที่ซื้อ ${chosen.length} รายการแล้ว`,
    undo: () => {
      const expenses = useTransactionStore.getState().transactions.filter((t) => expenseIds.includes(t.id))
      const supplies = useSupplyStore.getState().items.filter((i) => supplyIds.includes(i.id))
      if (expenses.length === 0 && supplies.length === 0) return { undone: false, message: 'รายการนี้ถูกลบไปแล้ว' }
      supplies.forEach((item) => useSupplyStore.getState().deleteItem(item.id))
      useTransactionStore.getState().deleteTransactions(expenses.map((t) => t.id))
      for (const record of written) {
        // Left alone when it changed since (a newer save, or another device).
        if (rememberedBy(record.id)?.updatedAt !== record.updatedAt) continue
        const before = previous.get(record.id)
        if (before) useRememberedItemStore.getState().restore(before)
        else useRememberedItemStore.getState().forget(record.id)
      }
      return { undone: true, message: 'ยกเลิกรายการแล้ว' }
    },
  }
}
