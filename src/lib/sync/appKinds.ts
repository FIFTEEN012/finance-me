import { useSupplyStore } from '@/store/useSupplyStore'
import { useRememberedItemStore } from '@/store/useRememberedItemStore'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import { useCategoryStore } from '@/store/useCategoryStore'
import { useBudgetStore } from '@/store/useBudgetStore'
import { useGoalStore } from '@/store/useGoalStore'
import { useDebtStore } from '@/store/useDebtStore'
import { useNutritionStore } from '@/store/useNutritionStore'
import { arrayKind } from './kinds'
import { healthProfileKind } from './healthProfileKind'
import { useMonthlyExpenseStore } from '@/store/useMonthlyExpenseStore'
import { monthlyExpenseKinds } from './monthlyExpenseKinds'
import { useRecurringStore } from '@/store/useRecurringStore'
import { useBillSplitStore } from '@/store/useBillSplitStore'
import {
  characterKind,
  dailyPlanSettingsKind,
  marathonPlanKind,
  seenUpdateKind,
  settingsKind,
  supplyCategoriesKind,
  weekMenuKind,
  weeklyPlanKind,
  workoutPlanKind,
} from './settingsKinds'
import { OLDEST_EDITED_AT, type SyncKindAdapter } from './engine'
import { useTransactionStore } from '@/store/useTransactionStore'
import { isRecurringOccurrence } from '@/lib/recurring'

/**
 * The record kinds this app syncs through the engine, each bound to the store
 * that holds it. Adding a kind = list it in `contract.ts` (`SHARED_TABLE_KINDS`
 * or `OWN_TABLE_KINDS`) and add its adapter here; the store's actions need no
 * sync code.
 */
export const APP_SYNC_KINDS: SyncKindAdapter[] = [
  arrayKind({ kind: 'supply', store: useSupplyStore, field: 'items' }),
  arrayKind({
    kind: 'transaction',
    store: useTransactionStore,
    field: 'transactions',
    // Every device records the same occurrence under the same id; recording it
    // must never beat a real edit or delete made elsewhere.
    addedAt: (tx) =>
      isRecurringOccurrence(tx, useRecurringStore.getState().recurrings) ? OLDEST_EDITED_AT : undefined,
  }),
  arrayKind({ kind: 'category', store: useCategoryStore, field: 'categories' }),
  arrayKind({ kind: 'budget', store: useBudgetStore, field: 'budgets' }),
  arrayKind({ kind: 'goal', store: useGoalStore, field: 'goals' }),
  arrayKind({ kind: 'debt', store: useDebtStore, field: 'debts' }),
  arrayKind({ kind: 'food-entry', store: useNutritionStore, field: 'food' }),
  arrayKind({ kind: 'water-entry', store: useNutritionStore, field: 'water' }),
  arrayKind({ kind: 'workout-session', store: useNutritionStore, field: 'exercise' }),
  healthProfileKind,
  ...monthlyExpenseKinds(useMonthlyExpenseStore),
  arrayKind({ kind: 'recurring-rule', store: useRecurringStore, field: 'recurrings' }),
  arrayKind({ kind: 'bill-split', store: useBillSplitStore, field: 'splits' }),
  settingsKind,
  workoutPlanKind,
  weeklyPlanKind,
  characterKind,
  supplyCategoriesKind,
  marathonPlanKind,
  arrayKind({ kind: 'remembered-item', store: useRememberedItemStore, field: 'items' }),
  arrayKind({ kind: 'dish', store: useDailyPlanStore, field: 'dishes' }),
  dailyPlanSettingsKind,
  weekMenuKind,
  seenUpdateKind,
]
