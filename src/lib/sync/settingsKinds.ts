import type { StoreApi } from 'zustand'
import { useCharacterStore } from '@/store/useCharacterStore'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import { useMarathonPlanStore } from '@/store/useMarathonPlanStore'
import { useSeenUpdateStore } from '@/store/useSeenUpdateStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useSupplyCategoryStore } from '@/store/useSupplyCategoryStore'
import { useWorkoutPlanStore } from '@/store/useWorkoutPlanStore'
import type { RecordKind } from './contract'
import type { RecordData, SyncKindAdapter } from './engine'
import { singletonKind } from './kinds'

/**
 * A one-per-user record made of some fields of a store. An edit is always
 * sent, defaults included: putting a setting back to its default, or ending
 * a Workout Plan, is an edit other devices must see. A device whose store
 * still holds only its defaults uploads nothing at its first sync, so a
 * fresh browser can never claim the record before a device holding the
 * user's real pre-sync data does. A deleted record or missing field = the
 * store's default.
 */
function fieldsKind<S>(kind: RecordKind, store: StoreApi<S>, fields: (keyof S & string)[]): SyncKindAdapter {
  return singletonKind({
    kind,
    id: kind,
    store,
    fields,
    read: (state) => Object.fromEntries(fields.map((f) => [f, state[f]])) as RecordData,
    untouched: (state) => {
      const initial = store.getInitialState()
      return fields.every((f) => JSON.stringify(state[f]) === JSON.stringify(initial[f]))
    },
    write: (data) => {
      const initial = store.getInitialState()
      return Object.fromEntries(fields.map((f) => [f, data && f in data ? data[f] : initial[f]])) as Partial<S>
    },
  })
}

/** The user's own settings. The light/dark theme is not here: it is kept outside this store. */
export const settingsKind = fieldsKind('settings', useSettingsStore, [
  'displayName',
  'avatarEmoji',
  'currency',
  'firstDayOfWeek',
  'dateFormat',
  'numberFormat',
  'compactNumbers',
  'accentColor',
  'paydayDate',
  'reportCoverImage',
])

/** The in-progress Workout Plan with its ticked sets, and the plan being edited. */
export const workoutPlanKind = fieldsKind('workout-plan', useWorkoutPlanStore, ['active', 'draft'])

/**
 * The user's one Weekly Plan. Its own record, so replacing it or marking a day
 * done does not collide with ticks on the in-progress plan.
 */
export const weeklyPlanKind = fieldsKind('weekly-plan', useWorkoutPlanStore, ['weekly'])

/** The newest app update the user has seen. */
export const seenUpdateKind = fieldsKind('seen-update', useSeenUpdateStore, ['seenId'])

/** The user's one Character. */
export const characterKind = fieldsKind('character', useCharacterStore, ['character'])

/** The Categories the user marked as Supply Categories. */
export const supplyCategoriesKind = fieldsKind('supply-categories', useSupplyCategoryStore, ['markedIds'])

/** The user's one Marathon Plan. */
export const marathonPlanKind = fieldsKind('marathon-plan', useMarathonPlanStore, ['plan'])

/** What the user avoids and prefers in the Daily Plan, and the week picked for them. */
export const dailyPlanSettingsKind = fieldsKind('daily-plan-settings', useDailyPlanStore, ['settings'])
export const weekMenuKind = fieldsKind('week-menu', useDailyPlanStore, ['menu'])
