'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { toggleSupplyCategory } from '@/lib/supplyCategory'
import { useCategoryStore } from './useCategoryStore'

interface SupplyCategoryStore {
  /** Ids of the Supply Categories; null = never set (see isSupplyCategory). */
  markedIds: string[] | null
  setMarked: (categoryId: string, marked: boolean) => void
}

// One record per user, synced as 'supply-categories' (src/lib/sync/settingsKinds.ts).
export const useSupplyCategoryStore = create<SupplyCategoryStore>()(
  persist(
    (set) => ({
      markedIds: null,
      setMarked: (categoryId, marked) =>
        set((s) => ({
          markedIds: toggleSupplyCategory(useCategoryStore.getState().categories, s.markedIds, categoryId, marked),
        })),
    }),
    { name: 'finance-supply-categories' }
  )
)
