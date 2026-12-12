'use client'

import { create } from 'zustand'
import type { HealthFormId, QuickEntryType } from '@/lib/quickEntry'
import type { QuickEntrySaved } from '@/lib/saveQuickEntry'
import type { SupplyExpenseOffer } from '@/lib/supplyExpense'

/** A just-saved Food Expense the user chose "เพิ่มอาหารที่กิน" for. */
export interface QuickEntryFoodTarget {
  categoryName: string
  /** The saved Quick Entry (its addFood, and undo for the toast shown after). */
  saved: QuickEntrySaved
}

/** A just-saved Supply Expense the user chose "เพิ่มของใช้" for. */
export interface SupplyExpenseTarget {
  offer: SupplyExpenseOffer
  /** The Supply form's starting values, taken when it was opened. */
  initial: ReturnType<SupplyExpenseOffer['defaults']>
  /** Brings the confirmation back, naming the Supply just added if there is one. */
  confirm: (added?: string) => void
}

/** The photo chosen with "ถ่ายสลิป/ใบเสร็จ", and the tab it was chosen from. */
export interface SlipTarget {
  file: File
  type: QuickEntryType
}

interface QuickEntryStore {
  /** The Quick Entry wheel is open. */
  open: boolean
  setOpen: (open: boolean) => void
  /** The "เพิ่มอาหารที่กิน" dialog is open for this Food Expense. */
  foodTarget: QuickEntryFoodTarget | null
  setFoodTarget: (target: QuickEntryFoodTarget | null) => void
  /** The "เพิ่มของใช้" form is open for this Supply Expense. */
  supplyTarget: SupplyExpenseTarget | null
  setSupplyTarget: (target: SupplyExpenseTarget | null) => void
  /** The form open from the Health Tab. */
  healthForm: HealthFormId | null
  setHealthForm: (form: HealthFormId | null) => void
  /** The photo chosen with "ถ่ายของที่ซื้อ", while its Purchase Draft is open. */
  purchaseFile: File | null
  setPurchaseFile: (file: File | null) => void
  /** Set while the Slip Draft is open. */
  slip: SlipTarget | null
  setSlip: (slip: SlipTarget | null) => void
}

export const useQuickEntryStore = create<QuickEntryStore>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  foodTarget: null,
  setFoodTarget: (foodTarget) => set({ foodTarget }),
  supplyTarget: null,
  setSupplyTarget: (supplyTarget) => set({ supplyTarget }),
  healthForm: null,
  setHealthForm: (healthForm) => set({ healthForm }),
  purchaseFile: null,
  setPurchaseFile: (purchaseFile) => set({ purchaseFile }),
  slip: null,
  setSlip: (slip) => set({ slip }),
}))
