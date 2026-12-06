'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { highestLevelOf, type CharacterLook } from '@/lib/character'

interface CharacterStore {
  /** The chosen parts and colours as stored; draw them through resolveLook. */
  character: Record<string, unknown>
  choose: <K extends keyof CharacterLook>(slot: K, value: CharacterLook[K]) => void
  /** Records a Level the user reached; the highest one is kept, so unlocks outlast deleted records. */
  reachLevel: (level: number) => void
}

// One record per user, synced as 'character' (src/lib/sync/settingsKinds.ts). It
// is one object field so that what a newer app version adds survives an edit here.
export const useCharacterStore = create<CharacterStore>()(
  persist(
    (set) => ({
      character: {},
      choose: (slot, value) => set((s) => ({ character: { ...s.character, [slot]: value } })),
      reachLevel: (level) =>
        set((s) => (level > highestLevelOf(s.character) ? { character: { ...s.character, highestLevel: level } } : s)),
    }),
    { name: 'finance-character' }
  )
)
