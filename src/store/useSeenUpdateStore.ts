'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { UPDATES } from '@/lib/updates'

interface SeenUpdateStore {
  /** Id of the newest update the user has seen; null = none yet. */
  seenId: string | null
  /** Whether the list of updates is open. Not persisted. */
  open: boolean
  markSeen: (id: string) => void
  /** Opens the list, which counts as seeing the newest update. */
  show: () => void
  close: () => void
}

// One record per user, synced as 'seen-update' (src/lib/sync/settingsKinds.ts),
// apart from the settings so dismissing on a new device cannot overwrite them.
export const useSeenUpdateStore = create<SeenUpdateStore>()(
  persist(
    (set, get) => ({
      seenId: null,
      open: false,
      markSeen: (id) => set((s) => (s.seenId !== null && s.seenId >= id ? s : { seenId: id })),
      show: () => {
        if (UPDATES[0]) get().markSeen(UPDATES[0].id)
        set({ open: true })
      },
      close: () => set({ open: false }),
    }),
    { name: 'finance-seen-update', partialize: (s) => ({ seenId: s.seenId }) }
  )
)
