'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RememberedItem } from '@/types'
import { productKey } from '@/lib/supplies'

interface RememberedItemStore {
  items: RememberedItem[]
  /** Replaces what is remembered for this product name. */
  remember: (input: Omit<RememberedItem, 'id' | 'updatedAt'>) => void
  forget: (id: string) => void
  /** Puts back a record as it was (undo). */
  restore: (item: RememberedItem) => void
}

const upsert = (items: RememberedItem[], item: RememberedItem) =>
  items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item]

export const useRememberedItemStore = create<RememberedItemStore>()(
  persist(
    (set) => ({
      items: [],
      remember: (input) =>
        set((s) => ({
          items: upsert(s.items, { ...input, id: productKey(input.name), updatedAt: new Date().toISOString() }),
        })),
      forget: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      restore: (item) => set((s) => ({ items: upsert(s.items, item) })),
    }),
    { name: 'finance-remembered-items' }
  )
)
