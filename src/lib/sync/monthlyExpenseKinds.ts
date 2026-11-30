import type { StoreApi } from 'zustand'
import type { MonthlyExpenseLog } from '@/types'
import { arrayKind, keyedListKind } from './kinds'
import type { SyncKindAdapter } from './engine'

type MonthlyExpenseState = {
  logs: MonthlyExpenseLog[]
  trackedCategoryIds: string[]
}

/**
 * The monthly expense log kinds, bound to a store shaped like `useMonthlyExpenseStore`.
 * Each tracked category is its own record (id = category id, data
 * `{ categoryId }`), so tracking on one device and untracking another
 * category on a second device both survive.
 */
export function monthlyExpenseKinds(store: StoreApi<MonthlyExpenseState>): SyncKindAdapter[] {
  return [
    arrayKind({ kind: 'monthly-expense-log', store, field: 'logs' }),
    keyedListKind<MonthlyExpenseState, string>({
      kind: 'monthly-tracked-category',
      store,
      read: (s) => s.trackedCategoryIds,
      write: (trackedCategoryIds) => ({ trackedCategoryIds }),
      idOf: (categoryId) => categoryId,
      toData: (categoryId) => ({ categoryId }),
      fromData: (data) => String(data.categoryId),
    }),
  ]
}
