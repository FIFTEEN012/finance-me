'use client'

/** The signed-in user's Character, head and shoulders, for the round avatar spots. */
import { useMemo } from 'react'

import { useHydrated } from '@/hooks/useHydrated'
import { DEFAULT_LOOK, resolveLook } from '@/lib/character'
import { cn } from '@/lib/utils'
import { useCharacterStore } from '@/store/useCharacterStore'
import { CharacterArt } from './CharacterArt'

export function useCharacterLook() {
  const stored = useCharacterStore((s) => s.character)
  const hydrated = useHydrated()
  // The server does not know the Character: it renders the default.
  return useMemo(() => (hydrated ? resolveLook(stored) : DEFAULT_LOOK), [stored, hydrated])
}

export function CharacterAvatar({ className }: { className?: string }) {
  const look = useCharacterLook()
  return <CharacterArt look={look} view="head" className={cn('size-full', className)} />
}
