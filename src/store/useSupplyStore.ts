'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SupplyItem } from '@/types'
import { todayKey } from '@/lib/recurring'

export type SupplyInput = Pick<SupplyItem, 'name' | 'startDate' | 'finishedDate' | 'price' | 'quantity' | 'unit' | 'note' | 'shape' | 'expectedDays'>

interface SupplyStore {
  items: SupplyItem[]
  /** Returns the new item's id (used to undo it). */
  addItem: (input: SupplyInput) => string
  /** Like addItem, linked to the Supply Expense it was bought with. */
  addItemForExpense: (expenseId: string, input: SupplyInput) => string
  /** Drops the link of every Supply bought with one of these expenses (they were deleted). */
  unlinkSupplyExpenses: (expenseIds: string[]) => void
  /** Moves the links of one expense to another (it was split). */
  relinkSupplyExpense: (fromId: string, toId: string) => void
  updateItem: (id: string, input: SupplyInput) => void
  deleteItem: (id: string) => void
  markFinished: (id: string, finishedDate: string) => void
  /** Undoes a finish recorded by mistake. */
  markInUse: (id: string) => void
  /** Starts a new item of the same product from today. */
  restock: (id: string) => void
}

export const useSupplyStore = create<SupplyStore>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (input) => {
        const id = crypto.randomUUID()
        set((s) => ({
          items: [...s.items, { ...input, id, createdAt: new Date().toISOString() }],
        }))
        return id
      },
      addItemForExpense: (expenseId, input) => {
        const id = get().addItem(input)
        set((s) => ({
          items: s.items.map((item) => (item.id === id ? { ...item, supplyExpenseId: expenseId } : item)),
        }))
        return id
      },
      unlinkSupplyExpenses: (expenseIds) =>
        set((s) => {
          const linked = (item: SupplyItem) => !!item.supplyExpenseId && expenseIds.includes(item.supplyExpenseId)
          if (!s.items.some(linked)) return s
          return { items: s.items.map((item) => (linked(item) ? { ...item, supplyExpenseId: undefined } : item)) }
        }),
      relinkSupplyExpense: (fromId, toId) =>
        set((s) => {
          if (!s.items.some((item) => item.supplyExpenseId === fromId)) return s
          return {
            items: s.items.map((item) => (item.supplyExpenseId === fromId ? { ...item, supplyExpenseId: toId } : item)),
          }
        }),
      updateItem: (id, input) =>
        set((s) => ({
          items: s.items.map((item) => (item.id === id ? { ...item, ...input } : item)),
        })),
      deleteItem: (id) => set((s) => ({ items: s.items.filter((item) => item.id !== id) })),
      markFinished: (id, finishedDate) =>
        set((s) => ({
          items: s.items.map((item) => (item.id === id ? { ...item, finishedDate } : item)),
        })),
      markInUse: (id) =>
        set((s) => ({
          items: s.items.map((item) => (item.id === id ? { ...item, finishedDate: undefined } : item)),
        })),
      restock: (id) => {
        const source = get().items.find((item) => item.id === id)
        if (!source) return
        get().addItem({
          name: source.name,
          startDate: todayKey(),
          price: source.price,
          quantity: source.quantity,
          unit: source.unit,
          shape: source.shape,
          expectedDays: source.expectedDays,
        })
      },
    }),
    { name: 'finance-supplies' }
  )
)
