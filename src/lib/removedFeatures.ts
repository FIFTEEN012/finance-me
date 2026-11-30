import { isRetiredKind } from '@/lib/sync/contract'
import { SYNC_ENGINE_KEYS, type SyncStorage } from '@/lib/sync/engine'

/**
 * localStorage keys of removed features (the investment portfolio, #42). A
 * browser that ran the old app may still hold them.
 */
const REMOVED_FEATURE_KEYS = ['finance-investments', 'finance-last-portfolio-snapshot']

function readList(storage: SyncStorage, key: string): unknown[] | null {
  try {
    const value = JSON.parse(storage.getItem(key) ?? 'null')
    return Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

/** Keeps only the entries of the list under `key` for which `keep` holds; writes only when something goes. */
function filterList(storage: SyncStorage, key: string, keep: (entry: unknown) => boolean) {
  const list = readList(storage, key)
  if (!list) return
  const kept = list.filter(keep)
  if (kept.length !== list.length) storage.setItem(key, JSON.stringify(kept))
}

const kindOfKey = (entry: unknown) => (typeof entry === 'string' ? entry.split('\u0000')[0] : '')

/**
 * Removes what removed features left in this browser: their persisted stores
 * (and the old sync's markers for them), and their records in the sync
 * engine's queue, refused list and uploaded kinds. Run on load, before the
 * sync engine reads its state. Safe to run every time.
 */
export function clearRemovedFeatureStorage(storage: SyncStorage) {
  try {
    for (const key of REMOVED_FEATURE_KEYS) {
      for (const k of [key, `${key}__synced_at`, `${key}__modified_at`]) {
        if (storage.getItem(k) !== null) storage.removeItem(k)
      }
    }
    filterList(storage, SYNC_ENGINE_KEYS.queue, (c) => !isRetiredKind(String((c as { kind?: unknown })?.kind)))
    filterList(storage, SYNC_ENGINE_KEYS.refused, (key) => !isRetiredKind(kindOfKey(key)))
    filterList(storage, SYNC_ENGINE_KEYS.uploadedKinds, (kind) => !isRetiredKind(String(kind)))
  } catch {
    // storage unavailable (private mode, blocked site data): nothing to clear
  }
}
