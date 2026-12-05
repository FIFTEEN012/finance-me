import 'server-only'

import { and, eq, getTableColumns, gt, isNull, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import * as schema from '@/db/schema'
import { financeCategories, syncResets, userRecords } from '@/db/schema'
import { defaultCategories } from '@/lib/defaultCategories'
import { DEFAULT_SUPPLY_CATEGORY_ID, DEFAULT_SUPPLY_CATEGORY_NAME } from '@/lib/supplyCategory'
import {
  DEFAULT_PULL_LIMIT,
  OWN_TABLE_KINDS,
  isStoredChange,
  type IncomingChange,
  type OwnTableKind,
  type PullResponse,
  type PushResponse,
  type PushResult,
  type RecordKind,
  type ResetResponse,
  type SyncChange,
  type SyncRecord,
} from './contract'
import { TABLE_KINDS, type TableKind } from './tableKinds'

type Db = PostgresJsDatabase<typeof schema>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/**
 * How far each pull cursor is set back from the server's clock. A push
 * transaction stamps `updated_at` when it starts but becomes visible when it
 * commits, so a pull running in between must not move the cursor past it.
 * Re-pulling a record a device already has is harmless.
 */
const CURSOR_OVERLAP_MS = 10_000

function toIso(value: Date | string): string {
  return (value instanceof Date ? value : new Date(value)).toISOString()
}

const tableKindOf = (kind: RecordKind): TableKind | undefined => TABLE_KINDS[kind as OwnTableKind]

/**
 * The sync columns every write sets: a delete is a tombstone whose
 * `deleted_at` is its edit time; `updated_at` (the pull cursor) is the
 * server's time.
 */
function syncStamp(editedAt: Date, deleted: boolean) {
  return { editedAt, deletedAt: deleted ? editedAt : null, updatedAt: sql`now()` }
}

/** On conflict: take the incoming sync columns (with `newerThanStored` as the condition). */
const TAKE_INCOMING_STAMP = {
  editedAt: sql`excluded.edited_at`,
  deletedAt: sql`excluded.deleted_at`,
  updatedAt: sql`now()`,
}

/** A record as sent to devices; a tombstone carries no data. */
function syncRecord(kind: RecordKind, id: string, editedAt: Date, deletedAt: Date | null, data: () => unknown): SyncRecord {
  return {
    kind,
    id,
    data: deletedAt ? null : data(),
    editedAt: toIso(editedAt),
    deletedAt: deletedAt ? toIso(deletedAt) : null,
  }
}

function sharedRecord(row: typeof userRecords.$inferSelect): SyncRecord {
  // Only RECORD_KINDS are ever written (the push schema refuses others).
  return syncRecord(row.kind as RecordKind, row.id, row.editedAt, row.deletedAt, () => row.data)
}

function tableRecord(kind: OwnTableKind, spec: TableKind, row: Record<string, unknown>): SyncRecord {
  return syncRecord(kind, String(row.id), row.editedAt as Date, row.deletedAt as Date | null, () => spec.toRecord(row))
}

/**
 * Last edit wins: the stored record is replaced only by a newer edit; on a
 * tie a delete beats an edit. So an older edit never brings back a delete.
 */
function newerThanStored(stored: { editedAt: unknown; deletedAt: unknown }): SQL {
  return sql`${stored.editedAt} < excluded.edited_at
    OR (${stored.editedAt} = excluded.edited_at
        AND excluded.deleted_at IS NOT NULL AND ${stored.deletedAt} IS NULL)`
}

/** A pull page token that is not one this server issued. */
export class InvalidPageToken extends Error {}

/**
 * Where a paged pull stands, carried in the opaque `next` token: the cursor
 * and generation as of the first page (so nothing committed meanwhile is
 * skipped by the cursor), the source being read (0 = user_records, then each
 * table kind) and the last record sent from it (server time to the
 * microsecond, kind, id).
 */
const pageTokenSchema = z.object({
  since: z.string().optional(),
  cursor: z.string(),
  generation: z.number().int().min(0),
  source: z.number().int().min(0),
  after: z.object({ at: z.string(), kind: z.string(), id: z.string() }).optional(),
})
type PageToken = z.infer<typeof pageTokenSchema>

function encodePage(token: PageToken): string {
  return Buffer.from(JSON.stringify(token)).toString('base64url')
}

function decodePage(page: string): PageToken {
  try {
    return pageTokenSchema.parse(JSON.parse(Buffer.from(page, 'base64url').toString('utf8')))
  } catch {
    throw new InvalidPageToken()
  }
}

/** Server time of a row to the microsecond (JS dates stop at milliseconds). */
const exactTime = (column: unknown) =>
  sql<string>`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')`
const afterTime = (at: string) => sql`(${at}::timestamp at time zone 'UTC')`

type Source = {
  kind?: string
  read(tx: Tx, ownerId: string, after: Date | undefined, from: PageToken['after'], limit: number): Promise<{ record: SyncRecord; at: string }[]>
}

const SOURCES: Source[] = [
  {
    async read(tx, ownerId, after, from, limit) {
      const t = userRecords
      const rows = await tx
        .select({ row: t, at: exactTime(t.updatedAt) })
        .from(t)
        .where(
          and(
            eq(t.ownerId, ownerId),
            after ? gt(t.updatedAt, after) : undefined,
            from
              ? sql`(${t.updatedAt}, ${t.kind} collate "C", ${t.id} collate "C") > (${afterTime(from.at)}, ${from.kind}, ${from.id})`
              : undefined,
          ),
        )
        .orderBy(t.updatedAt, sql`${t.kind} collate "C"`, sql`${t.id} collate "C"`)
        .limit(limit)
      return rows.map(({ row, at }) => ({ record: sharedRecord(row), at }))
    },
  },
  ...OWN_TABLE_KINDS.map(
    (kind): Source => ({
      kind,
      async read(tx, ownerId, after, from, limit) {
        const spec = TABLE_KINDS[kind]
        const t = spec.table
        const rows = (await tx
          .select({ row: t, at: exactTime(t.updatedAt) } as never)
          .from(t)
          .where(
            and(
              eq(t.ownerId, ownerId),
              after ? gt(t.updatedAt, after) : undefined,
              from
                ? sql`(${t.updatedAt}, ${t.id}::text collate "C") > (${afterTime(from.at)}, ${from.id})`
                : undefined,
            ),
          )
          .orderBy(t.updatedAt, sql`${t.id}::text collate "C"`)
          .limit(limit)) as unknown as { row: Record<string, unknown>; at: string }[]
        return rows.map(({ row, at }) => ({ record: tableRecord(kind, spec, row), at }))
      },
    }),
  ),
]

/**
 * Gives an account from before "ของใช้" was a default Category that Category,
 * once. The row is the memory of it: a user who deletes it leaves a tombstone,
 * and one who already has their own "ของใช้" gets a tombstone straight away, so
 * no device can add a second one. An account that never held a default
 * category is left alone: it is new, and its first device uploads them.
 */
async function addDefaultSupplyCategory(tx: Tx, ownerId: string) {
  const t = financeCategories
  const [seen] = await tx
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.ownerId, ownerId), eq(t.id, DEFAULT_SUPPLY_CATEGORY_ID)))
  if (seen) return
  const existing = await tx.select({ id: t.id, name: t.name, deletedAt: t.deletedAt }).from(t).where(eq(t.ownerId, ownerId))
  if (!existing.some((c) => defaultCategories.some((d) => d.id === c.id))) return

  const hasOwn = existing.some((c) => c.deletedAt === null && c.name.trim() === DEFAULT_SUPPLY_CATEGORY_NAME)
  const category = defaultCategories.find((c) => c.id === DEFAULT_SUPPLY_CATEGORY_ID)!
  const row = TABLE_KINDS.category.toRow(category as unknown as Record<string, unknown>)!
  // The oldest edit time: any edit or delete the user makes beats it.
  await tx
    .insert(t)
    .values({ ...row, ...syncStamp(new Date(0), hasOwn), ownerId, id: category.id } as never)
    .onConflictDoNothing()
}

/**
 * Records of `ownerId` received after `since` (all when absent), tombstones
 * included, at most `limit` per page; `next` is set while more follow.
 */
export async function pullRecords(
  db: Db,
  ownerId: string,
  { since, page, limit = DEFAULT_PULL_LIMIT }: { since?: string; page?: string; limit?: number } = {},
): Promise<PullResponse> {
  const resumed = page ? decodePage(page) : undefined
  // Under the owner's shared lock, so the generation and the records agree
  // (a Reset cannot run in between).
  return db.transaction(async (tx) => {
    await lockOwner(tx, ownerId, 'push')
    let token: PageToken
    if (resumed) {
      token = resumed
    } else {
      const [{ now }] = await tx.execute<{ now: Date | string }>(sql`select now() as now`)
      await addDefaultSupplyCategory(tx, ownerId)
      const { generation } = await lastReset(tx, ownerId)
      const cursor = new Date(new Date(now).getTime() - CURSOR_OVERLAP_MS).toISOString()
      token = { since, cursor, generation, source: 0 }
    }
    const after = token.since ? new Date(token.since) : undefined

    const records: SyncRecord[] = []
    let source = token.source
    let from = token.after
    let next: string | undefined
    while (source < SOURCES.length) {
      const room = limit - records.length
      if (room === 0) {
        next = encodePage({ ...token, source, after: from })
        break
      }
      const rows = await SOURCES[source].read(tx, ownerId, after, from, room + 1)
      const taken = rows.slice(0, room)
      records.push(...taken.map((r) => r.record))
      if (rows.length > room) {
        const last = taken[taken.length - 1]
        from = { at: last.at, kind: last.record.kind, id: last.record.id }
        next = encodePage({ ...token, source, after: from })
        break
      }
      source++
      from = undefined
    }
    return { records, cursor: token.cursor, generation: token.generation, ...(next ? { next } : {}) }
  })
}

const accepted = (change: SyncChange): PushResult => ({ kind: change.kind, id: change.id, status: 'accepted' })

/** The change lost (or could not be stored): the result carries what the server holds, if anything. */
async function rejected(tx: Tx, ownerId: string, change: SyncChange): Promise<PushResult> {
  const current = await storedRecord(tx, ownerId, change.kind, change.id)
  return { kind: change.kind, id: change.id, status: 'rejected', ...(current ? { current } : {}) }
}

async function pushShared(tx: Tx, ownerId: string, change: SyncChange): Promise<PushResult> {
  const written = await tx
    .insert(userRecords)
    .values({
      ownerId,
      kind: change.kind,
      id: change.id,
      data: change.data,
      ...syncStamp(new Date(change.editedAt), change.data === null),
    })
    .onConflictDoUpdate({
      target: [userRecords.ownerId, userRecords.kind, userRecords.id],
      set: { data: sql`excluded.data`, ...TAKE_INCOMING_STAMP },
      setWhere: newerThanStored(userRecords),
    })
    .returning({ id: userRecords.id })
  return written.length > 0 ? accepted(change) : rejected(tx, ownerId, change)
}

async function pushToTable(tx: Tx, ownerId: string, change: SyncChange, spec: TableKind): Promise<PushResult> {
  const t = spec.table
  const deleted = change.data === null
  const usableId = spec.acceptsId?.(change.id) ?? true
  const row = !usableId ? null : deleted ? spec.emptyRow : spec.toRow(change.data!)

  let written: unknown[] = []
  if (row) {
    const columns = getTableColumns(t) as Record<string, { name: string }>
    // An edit replaces every mapped column; a delete keeps the last values.
    const replaced = deleted
      ? {}
      : Object.fromEntries(Object.keys(row).map((key) => [key, sql.raw(`excluded."${columns[key].name}"`)]))
    written = await tx
      .insert(t)
      .values({
        ...spec.insertOnly,
        ...row,
        ownerId,
        id: change.id,
        ...syncStamp(new Date(change.editedAt), deleted),
      } as never)
      .onConflictDoUpdate({
        target: [t.ownerId, t.id],
        set: { ...replaced, ...TAKE_INCOMING_STAMP } as never,
        setWhere: newerThanStored(t),
      })
      .returning({ id: t.id })
  }
  return written.length > 0 ? accepted(change) : rejected(tx, ownerId, change)
}

/** Advisory lock namespace for a user's sync writes. */
const SYNC_LOCK_SPACE = 33_023

/**
 * Pushes take the owner's lock shared, a Reset takes it exclusively: a push
 * never runs half before and half after a Reset, so it cannot slip a record
 * from before the Reset in after it.
 */
async function lockOwner(tx: Tx, ownerId: string, mode: 'push' | 'reset') {
  await tx.execute(
    mode === 'reset'
      ? sql`select pg_advisory_xact_lock(${SYNC_LOCK_SPACE}, hashtext(${ownerId}))`
      : sql`select pg_advisory_xact_lock_shared(${SYNC_LOCK_SPACE}, hashtext(${ownerId}))`,
  )
}

/** The owner's Reset generation (0 = never reset) and when the last Reset ran. */
async function lastReset(tx: Tx, ownerId: string): Promise<{ generation: number; resetAt: Date | null }> {
  const [row] = await tx.select().from(syncResets).where(eq(syncResets.ownerId, ownerId))
  return { generation: row?.generation ?? 0, resetAt: row?.resetAt ?? null }
}

/** The stored record (tombstone included), if the server has one. */
async function storedRecord(tx: Tx, ownerId: string, kind: RecordKind, id: string): Promise<SyncRecord | undefined> {
  const spec = tableKindOf(kind)
  if (!spec) {
    const [row] = await tx
      .select()
      .from(userRecords)
      .where(and(eq(userRecords.ownerId, ownerId), eq(userRecords.kind, kind), eq(userRecords.id, id)))
    return row ? sharedRecord(row) : undefined
  }
  if (!(spec.acceptsId?.(id) ?? true)) return undefined
  const t = spec.table
  const [row] = (await tx
    .select()
    .from(t)
    .where(and(eq(t.ownerId, ownerId), eq(t.id, id)))) as Record<string, unknown>[]
  return row ? tableRecord(kind as OwnTableKind, spec, row) : undefined
}

/**
 * A change queued before its device heard of the user's last Reset was made
 * on data the Reset wiped: it loses, and the device gets what the server holds now (or,
 * for a record the server never had, a tombstone) so it drops its copy.
 */
async function refuseFromBeforeReset(tx: Tx, ownerId: string, change: SyncChange, resetAt: Date): Promise<PushResult> {
  const current =
    (await storedRecord(tx, ownerId, change.kind, change.id)) ??
    syncRecord(change.kind, change.id, resetAt, resetAt, () => null)
  return { kind: change.kind, id: change.id, status: 'rejected', current }
}

/**
 * Applies `changes` for `ownerId` in one transaction, last edit wins per
 * record (see `newerThanStored`). Kinds with a table of their own
 * (`TABLE_KINDS`) are written there; the rest go to `user_records`. A record
 * a kind cannot store (missing required fields) is refused, and so is every
 * change when `knownGeneration` (the Reset generation the device knew when it
 * queued them) is older than the owner's current one. A change of a retired
 * kind (`RETIRED_KINDS`) is answered as accepted and dropped. Edit times are
 * never compared with the server clock.
 */
export async function pushChanges(
  db: Db,
  ownerId: string,
  changes: IncomingChange[],
  knownGeneration?: number,
): Promise<PushResponse> {
  return db.transaction(async (tx) => {
    await lockOwner(tx, ownerId, 'push')
    const { generation, resetAt } = await lastReset(tx, ownerId)
    const queuedBeforeReset = resetAt !== null && knownGeneration !== undefined && knownGeneration < generation
    // Before the changes: a fresh browser's upload must not add a second "ของใช้".
    await addDefaultSupplyCategory(tx, ownerId)
    const results: PushResult[] = []
    for (const change of changes) {
      if (!isStoredChange(change)) {
        results.push({ kind: change.kind, id: change.id, status: 'accepted' })
        continue
      }
      if (queuedBeforeReset) {
        results.push(await refuseFromBeforeReset(tx, ownerId, change, resetAt))
        continue
      }
      const spec = tableKindOf(change.kind)
      results.push(spec ? await pushToTable(tx, ownerId, change, spec) : await pushShared(tx, ownerId, change))
    }
    return { results, generation }
  })
}

/**
 * Reset (GLOSSARY), in one transaction: every live User Data record of
 * `ownerId` becomes a tombstone edited at the Reset time (server clock), the
 * default categories are written back live at that time (also those the user
 * had deleted; same ids on every device), and a new Reset generation starts
 * so pushes a device queued before it heard of the Reset are refused. Device Preferences are not on the
 * server and are untouched; other users' rows are not touched.
 */
export async function resetRecords(db: Db, ownerId: string): Promise<ResetResponse> {
  return db.transaction(async (tx) => {
    await lockOwner(tx, ownerId, 'reset')
    const [{ now }] = await tx.execute<{ now: Date | string }>(sql`select now() as now`)
    // Millisecond precision, like every edit time a device sends.
    const resetAt = new Date(now)

    await tx
      .update(userRecords)
      .set({ data: null, ...syncStamp(resetAt, true) })
      .where(and(eq(userRecords.ownerId, ownerId), isNull(userRecords.deletedAt)))
    for (const spec of Object.values(TABLE_KINDS)) {
      const t = spec.table
      await tx
        .update(t)
        .set(syncStamp(resetAt, true) as never)
        .where(and(eq(t.ownerId, ownerId), isNull(t.deletedAt)))
    }

    for (const category of defaultCategories) {
      const row = TABLE_KINDS.category.toRow(category as unknown as Record<string, unknown>)!
      const written = { ...row, ...syncStamp(resetAt, false) }
      await tx
        .insert(financeCategories)
        .values({ ...written, ownerId, id: category.id } as never)
        .onConflictDoUpdate({ target: [financeCategories.ownerId, financeCategories.id], set: written as never })
    }

    const [{ generation }] = await tx
      .insert(syncResets)
      .values({ ownerId, resetAt, generation: 1 })
      .onConflictDoUpdate({
        target: syncResets.ownerId,
        set: { resetAt, generation: sql`${syncResets.generation} + 1` },
      })
      .returning({ generation: syncResets.generation })

    return { resetAt: resetAt.toISOString(), generation }
  })
}
