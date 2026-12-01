'use client'

import { create } from 'zustand'
import type { QuickEntrySaved } from '@/lib/saveQuickEntry'

/** A just-saved Food Expense the user chose "เพิ่มอาหารที่กิน" for. */
export interface QuickEntryFoodTarget {
  categoryName: string
  /** The saved Quick Entry (its addFood, and undo for the toast shown after). */
  saved: QuickEntrySaved
}

interface QuickEntryStore {
  /** The Quick Entry wheel is open. */
  open: boolean
  setOpen: (open: boolean) => void
  /** The "เพิ่มอาหารที่กิน" dialog is open for this Food Expense. */
  foodTarget: QuickEntryFoodTarget | null
  setFoodTarget: (target: QuickEntryFoodTarget | null) => void
}

export const useQuickEntryStore = create<QuickEntryStore>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  foodTarget: null,
  setFoodTarget: (foodTarget) => set({ foodTarget }),
}))
