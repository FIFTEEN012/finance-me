'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CharacterLook } from '@/lib/character'

interface CharacterStore {
  /** The chosen parts and colours as stored; draw them through resolveLook. */
  character: Record<string, unknown>
  choose: <K extends keyof CharacterLook>(slot: K, value: CharacterLook[K]) => void
}

// One record per user, synced as 'character' (src/lib/sync/settingsKinds.ts). It
// is one object field so that what a newer app version adds survives an edit here.
export const useCharacterStore = create<CharacterStore>()(
  persist(
    (set) => ({
      character: {},
      choose: (slot, value) => set((s) => ({ character: { ...s.character, [slot]: value } })),
    }),
    { name: 'finance-character' }
  )
)
