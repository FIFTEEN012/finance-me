'use client'

import { useMemo } from 'react'
import { calculateXp, levelFor } from '@/lib/xp'
import { useGoalStore } from '@/store/useGoalStore'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useSupplyStore } from '@/store/useSupplyStore'
import { useTransactionStore } from '@/store/useTransactionStore'

/** The user's XP and Level now, worked out from their records. */
export function useXp() {
  const transactions = useTransactionStore((s) => s.transactions)
  const goals = useGoalStore((s) => s.goals)
  const food = useNutritionStore((s) => s.food)
  const water = useNutritionStore((s) => s.water)
  const exercise = useNutritionStore((s) => s.exercise)
  const supplies = useSupplyStore((s) => s.items)
  return useMemo(() => {
    const xp = calculateXp({ transactions, goals, food, water, exercise, supplies })
    return { xp, level: levelFor(xp) }
  }, [transactions, goals, food, water, exercise, supplies])
}
