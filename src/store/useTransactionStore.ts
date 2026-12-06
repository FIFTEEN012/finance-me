'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Transaction, TransactionType } from '@/types'
import { useNutritionStore } from './useNutritionStore'
import { useSupplyStore } from './useSupplyStore'

export type SplitPart = Pick<Transaction, 'categoryId' | 'amount' | 'description'>

interface TransactionStore {
  transactions: Transaction[]
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => string
  addGeneratedTransactions: (transactions: Transaction[]) => void
  updateTransaction: (id: string, t: Partial<Omit<Transaction, 'id' | 'createdAt'>>) => void
  deleteTransaction: (id: string) => void
  deleteTransactions: (ids: string[]) => void
  /**
   * Replaces a transaction with one new row per part (same type, date, note, tags).
   * Linked Food Entries and Supplies move to the first row. Returns the new ids in order.
   */
  splitTransaction: (id: string, parts: SplitPart[]) => string[]
  recategorizeTransactions: (ids: string[], categoryId: string) => void
  bulkAddTag: (ids: string[], tag: string) => void
  bulkRemoveTag: (ids: string[], tag: string) => void
  getAllTags: () => string[]
  getTransactionsByMonth: (month: number, year: number) => Transaction[]
  getSumByTypeAndMonth: (type: TransactionType, month: number, year: number) => number
  replaceTransactions: (transactions: Transaction[]) => void
}

/**
 * Transactions on this device. Every change made here reaches the server and
 * other devices through the sync engine (`src/lib/sync/appKinds.ts`), so the
 * actions only change local state.
 */
export const useTransactionStore = create<TransactionStore>()(
  persist(
    (set, get) => ({
      transactions: [],
      addTransaction: (t) => {
        const id = crypto.randomUUID()
        const newTx = { ...t, id, createdAt: new Date().toISOString() }
        set((s) => ({
          transactions: [newTx, ...s.transactions],
        }))
        return id
      },
      addGeneratedTransactions: (transactions) => {
        set((s) => ({ transactions: [...transactions, ...s.transactions] }))
      },
      updateTransaction: (id, t) => {
        set((s) => ({
          transactions: s.transactions.map((tx) =>
            tx.id === id ? { ...tx, ...t } : tx
          ),
        }))
      },
      deleteTransaction: (id) => {
        set((s) => ({
          transactions: s.transactions.filter((tx) => tx.id !== id),
        }))
        useNutritionStore.getState().unlinkFoodExpenses([id])
        useSupplyStore.getState().unlinkSupplyExpenses([id])
      },
      deleteTransactions: (ids) => {
        set((s) => ({
          transactions: s.transactions.filter((tx) => !ids.includes(tx.id)),
        }))
        useNutritionStore.getState().unlinkFoodExpenses(ids)
        useSupplyStore.getState().unlinkSupplyExpenses(ids)
      },
      splitTransaction: (id, parts) => {
        const original = get().transactions.find((tx) => tx.id === id)
        if (!original || parts.length === 0) return []
        const ids = parts.map((p) =>
          get().addTransaction({
            categoryId: p.categoryId,
            type: original.type,
            amount: p.amount,
            description: p.description || original.description,
            note: original.note,
            tags: original.tags,
            date: original.date,
          })
        )
        useNutritionStore.getState().relinkFoodExpense(id, ids[0])
        useSupplyStore.getState().relinkSupplyExpense(id, ids[0])
        get().deleteTransaction(id)
        return ids
      },
      recategorizeTransactions: (ids, categoryId) =>
        set((s) => ({
          transactions: s.transactions.map((tx) =>
            ids.includes(tx.id) ? { ...tx, categoryId } : tx
          ),
        })),
      bulkAddTag: (ids, tag) =>
        set((s) => ({
          transactions: s.transactions.map((tx) => {
            if (!ids.includes(tx.id)) return tx
            const existing = tx.tags ?? []
            if (existing.includes(tag)) return tx
            return { ...tx, tags: [...existing, tag] }
          }),
        })),
      bulkRemoveTag: (ids, tag) =>
        set((s) => ({
          transactions: s.transactions.map((tx) => {
            if (!ids.includes(tx.id)) return tx
            return { ...tx, tags: (tx.tags ?? []).filter((t) => t !== tag) }
          }),
        })),
      getAllTags: () => {
        const set2 = new Set<string>()
        get().transactions.forEach((tx) => tx.tags?.forEach((t) => set2.add(t)))
        return Array.from(set2).sort()
      },
      getTransactionsByMonth: (month, year) =>
        get().transactions.filter((t) => {
          const d = new Date(t.date)
          return d.getMonth() + 1 === month && d.getFullYear() === year
        }),
      getSumByTypeAndMonth: (type, month, year) =>
        get()
          .getTransactionsByMonth(month, year)
          .filter((t) => t.type === type)
          .reduce((sum, t) => sum + t.amount, 0),
      replaceTransactions: (transactions) => set({ transactions }),
    }),
    { name: 'finance-transactions' }
  )
)
