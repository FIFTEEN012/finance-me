'use client'

import { useEffect } from 'react'
import { useXp } from '@/hooks/useXp'
import { useCharacterStore } from '@/store/useCharacterStore'

/** Keeps the highest Level reached in the Character record, so unlocks outlast deleted records. */
export function LevelUnlockTracker() {
  const { level } = useXp()
  const reachLevel = useCharacterStore((s) => s.reachLevel)
  useEffect(() => reachLevel(level), [level, reachLevel])
  return null
}
