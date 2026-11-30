'use client'

import { create } from 'zustand'

export interface SentenceEntryPrefill {
  type?:        'INCOME' | 'EXPENSE'
  amount?:      number
  description?: string
  date?:        Date
  categoryId?:  string
}

interface SentenceEntryStore {
  open:      boolean
  scanOpen:  boolean
  prefill:   SentenceEntryPrefill | null
  setOpen:   (open: boolean, prefill?: SentenceEntryPrefill) => void
  setScanOpen: (open: boolean) => void
  clearPrefill: () => void
}

export const useSentenceEntryStore = create<SentenceEntryStore>()((set) => ({
  open:      false,
  scanOpen:  false,
  prefill:   null,
  setOpen:   (open, prefill) => set({ open, prefill: prefill ?? null }),
  setScanOpen: (scanOpen) => set({ scanOpen }),
  clearPrefill: () => set({ prefill: null }),
}))
