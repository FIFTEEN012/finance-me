'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type SuppliesView = 'list' | 'grid'

interface SuppliesViewStore {
  view:    SuppliesView
  setView: (view: SuppliesView) => void
}

/** How the supplies page lays out its items. A Device Preference: it stays on this device. */
export const useSuppliesViewStore = create<SuppliesViewStore>()(
  persist(
    (set) => ({
      view:    'list',
      setView: (view) => set({ view }),
    }),
    { name: 'finance-supplies-view' }
  )
)
