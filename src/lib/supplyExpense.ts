'use client'

/** "เพิ่มของใช้" after saving a Supply Expense: Supplies linked to that expense. */
import { isSupplyCategory } from '@/lib/supplyCategory'
import { todayKey } from '@/lib/recurring'
import { useCategoryStore } from '@/store/useCategoryStore'
import { useSupplyCategoryStore } from '@/store/useSupplyCategoryStore'
import { useSupplyStore, type SupplyInput } from '@/store/useSupplyStore'
import { useTransactionStore } from '@/store/useTransactionStore'

export interface SupplyExpenseOffer {
  /** Adds one Supply linked to the expense; returns its id. Throws, in Thai, once the expense is gone. */
  add: (supply: SupplyInput) => string
  /**
   * What the Supply form starts with: the expense's date (today, if it is
   * dated ahead) and what of its amount is not on a linked Supply yet.
   */
  defaults: () => { startDate: string; price?: number }
}

/** The offer for expense `expenseId`; undefined unless it is a Supply Expense. */
export function supplyExpenseOffer(expenseId: string): SupplyExpenseOffer | undefined {
  const find = () => useTransactionStore.getState().transactions.find((t) => t.id === expenseId)
  const expense = find()
  if (!expense || expense.type !== 'EXPENSE') return undefined
  const category = useCategoryStore.getState().categories.find((c) => c.id === expense.categoryId)
  if (!isSupplyCategory(category, useSupplyCategoryStore.getState().markedIds)) return undefined

  const current = () => {
    const found = find()
    if (!found) throw new Error('รายการนี้ถูกลบไปแล้ว')
    return found
  }
  return {
    add: (supply) => {
      current()
      return useSupplyStore.getState().addItemForExpense(expenseId, supply)
    },
    defaults: () => {
      const { amount, date } = current()
      const linked = useSupplyStore.getState().items.filter((i) => i.supplyExpenseId === expenseId)
      // In satang, so 200 − 89.10 is not 110.90000000000001.
      const left = Math.round(amount * 100) - linked.reduce((sum, i) => sum + Math.round((i.price ?? 0) * 100), 0)
      const today = todayKey()
      return { startDate: date > today ? today : date, price: left > 0 ? left / 100 : undefined }
    },
  }
}
