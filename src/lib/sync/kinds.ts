import type { StoreApi } from 'zustand'
import type { RecordKind } from './contract'
import type { RecordData, SyncKindAdapter } from './engine'

type WithId = { id: string }

/** Zustand persist exposes `hasHydrated`; a store without persist counts as hydrated. */
function isHydrating(store: unknown): boolean {
  const persist = (store as { persist?: { hasHydrated?: () => boolean } }).persist
  return persist?.hasHydrated?.() === false
}

/**
 * Adapter for a record kind kept as an array of `{ id, … }` in one field of a
 * zustand store, e.g. `arrayKind({ kind: 'supply', store: useSupplyStore, field: 'items' })`.
 *
 * Local edits are found by diffing the array on every store change (a new
 * object for an id = edited, a missing id = deleted), so the store's actions
 * need no sync code. Rehydration from localStorage is not an edit.
 */
export function arrayKind<S, F extends keyof S>(opts: {
  kind: RecordKind
  store: StoreApi<S>
  field: F & (S[F] extends WithId[] ? F : never)
  /**
   * Edit time for a newly added item instead of now, e.g. `OLDEST_EDITED_AT`
   * for an item any real edit or delete elsewhere should beat.
   */
  addedAt?: (item: S[F] extends (infer T)[] ? T : never) => string | undefined
}): SyncKindAdapter {
  const { kind, store, field, addedAt } = opts
  const itemsOf = (state: S) => (state[field] as unknown as WithId[]) ?? []

  return {
    kind,
    snapshot: () => itemsOf(store.getState()).map((item) => ({ id: item.id, data: item as unknown as RecordData })),
    apply(records) {
      store.setState((state) => {
        const items = [...itemsOf(state)]
        for (const { id, data } of records) {
          const at = items.findIndex((item) => item.id === id)
          if (data === null) {
            if (at !== -1) items.splice(at, 1)
          } else if (at === -1) {
            items.push(data as unknown as WithId)
          } else {
            items[at] = data as unknown as WithId
          }
        }
        return { [field]: items } as Partial<S>
      })
    },
    watch(onChange) {
      return store.subscribe((state, prev) => {
        const next = itemsOf(state)
        const before = itemsOf(prev)
        if (next === before || isHydrating(store)) return
        const prevById = new Map(before.map((item) => [item.id, item]))
        const nextIds = new Set<string>()
        for (const item of next) {
          nextIds.add(item.id)
          const old = prevById.get(item.id)
          if (old === item) continue
          const editedAt = old === undefined ? addedAt?.(item as never) : undefined
          onChange(item.id, item as unknown as RecordData, editedAt)
        }
        for (const item of before) if (!nextIds.has(item.id)) onChange(item.id, null)
      })
    },
  }
}

/**
 * Adapter for a record kind with one record per user, held as a few fields of
 * a zustand store, e.g. the health profile with its calorie and water goals.
 *
 * - `read(state)` returns the record, or null while the user has entered
 *   nothing (store defaults are not uploaded, so they never overwrite a
 *   record saved on another device).
 * - `write(data)` returns the store fields for a record, or for null (deleted)
 *   the store's defaults.
 * - `fields` lists the store fields the record is made of: a change to any of
 *   them is an edit.
 * - `untouched(state)`, when given, is true while the store still holds its
 *   defaults. The first sync does not upload such a record: it would be stored
 *   at the oldest edit time, and the server keeps the stored record on a tie,
 *   so it would beat a device's real pre-sync record uploaded later. A later
 *   edit back to the defaults is still sent (it carries a real edit time).
 */
export function singletonKind<S>(opts: {
  kind: RecordKind
  id: string
  store: StoreApi<S>
  fields: (keyof S)[]
  read: (state: S) => RecordData | null
  write: (data: RecordData | null) => Partial<S>
  untouched?: (state: S) => boolean
}): SyncKindAdapter {
  const { kind, id, store, fields, read, write, untouched } = opts

  return {
    kind,
    snapshot() {
      const state = store.getState()
      const data = read(state)
      return data === null || untouched?.(state) ? [] : [{ id, data }]
    },
    apply(records) {
      const mine = records.filter((r) => r.id === id)
      if (mine.length === 0) return
      store.setState(write(mine[mine.length - 1].data))
    },
    watch(onChange) {
      return store.subscribe((state, prev) => {
        if (isHydrating(store) || fields.every((f) => state[f] === prev[f])) return
        const data = read(state)
        if (data !== null) onChange(id, data)
      })
    },
  }
}

/**
 * Like `arrayKind`, for a list whose items carry no `id` field: `idOf` names
 * each item and `toData`/`fromData` convert it to and from a record. Local
 * edits are found by diffing the list on every store change.
 */
export function keyedListKind<S, T>(opts: {
  kind: RecordKind
  store: StoreApi<S>
  read: (state: S) => T[]
  write: (items: T[]) => Partial<S>
  idOf: (item: T) => string
  toData: (item: T) => RecordData
  fromData: (data: RecordData) => T
}): SyncKindAdapter {
  const { kind, store, idOf, toData, fromData } = opts
  const read = (state: S) => opts.read(state) ?? []

  return {
    kind,
    snapshot: () => read(store.getState()).map((item) => ({ id: idOf(item), data: toData(item) })),
    apply(records) {
      store.setState((state) => {
        const items = [...read(state)]
        for (const { id, data } of records) {
          const at = items.findIndex((item) => idOf(item) === id)
          if (data === null) {
            if (at !== -1) items.splice(at, 1)
          } else if (at === -1) {
            items.push(fromData(data))
          } else {
            items[at] = fromData(data)
          }
        }
        return opts.write(items)
      })
    },
    watch(onChange) {
      return store.subscribe((state, prev) => {
        const next = read(state)
        const before = read(prev)
        if (next === before || isHydrating(store)) return
        const prevById = new Map(before.map((item) => [idOf(item), item]))
        const nextIds = new Set<string>()
        for (const item of next) {
          const id = idOf(item)
          nextIds.add(id)
          if (prevById.get(id) !== item) onChange(id, toData(item))
        }
        for (const item of before) if (!nextIds.has(idOf(item))) onChange(idOf(item), null)
      })
    },
  }
}
