import 'server-only'

import { and, eq, lt, sql } from 'drizzle-orm'
import { getDatabase } from '@/db/client'
import { aiUsage } from '@/db/schema'

/**
 * AI features that spend the owner's Gemini credits, and how many requests
 * each signed-in account may make per day. The Coach stays at the 5 a day
 * ADR-0004 promised; a food photo is the spec's 10 image imports a day.
 */
export type AiUsageKind = 'coach' | 'food-photo'

export const AI_DAILY_LIMIT: Record<AiUsageKind, number> = {
  coach: 5,
  'food-photo': 10,
}

/** Shown when the quota lookup itself fails (database unreachable, bad SQL). */
export const AI_QUOTA_UNAVAILABLE_MESSAGE = 'ตรวจสอบโควตาการใช้ AI ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'

export type AiUsageReservation =
  | { reserved: true; day: string; count: number; limit: number; resetsAt: number }
  | { reserved: false; limit: number; resetsAt: number }

/** `en-CA` formats as YYYY-MM-DD. */
const bangkokDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** The Asia/Bangkok calendar day `now` falls in, as YYYY-MM-DD. */
export function aiUsageDay(now: Date): string {
  return bangkokDay.format(now)
}

/** Epoch ms of the next Bangkok midnight after `day` (Bangkok is UTC+7, no DST). */
export function aiUsageResetAt(day: string): number {
  const next = new Date(`${day}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return Date.parse(`${next.toISOString().slice(0, 10)}T00:00:00+07:00`)
}

/** Whole seconds until the quota resets; at least 1, since Retry-After must be positive. */
export function retryAfterSeconds(resetsAt: number, now = Date.now()): number {
  return Math.max(1, Math.ceil((resetsAt - now) / 1000))
}

type AiUsageDatabase = ReturnType<typeof getDatabase>

/**
 * The reservation statement: insert the day's first unit, or bump the count
 * only while it is still under `limit`. Postgres does both in one statement,
 * so parallel requests cannot overdraw the quota; when the row is already at
 * the limit nothing is returned.
 */
export function reserveAiUsageStatement(
  database: AiUsageDatabase,
  ownerId: string,
  kind: AiUsageKind,
  day: string,
  limit: number,
) {
  return database
    .insert(aiUsage)
    .values({ ownerId, day, kind, count: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.ownerId, aiUsage.day, aiUsage.kind],
      set: { count: sql`${aiUsage.count} + 1` },
      setWhere: lt(aiUsage.count, limit),
    })
    .returning({ count: aiUsage.count })
}

/**
 * Reserves one request of `kind` for `ownerId` today. The insert-or-increment
 * carries `WHERE count < limit`, so the database decides atomically: the
 * caller gets `reserved: true` only if a unit was actually taken, and
 * `reserved: false` (with the reset time) once the day's quota is used up.
 * Call {@link refundAiUsage} when the provider call then fails.
 */
export async function reserveAiUsage(
  ownerId: string,
  kind: AiUsageKind,
  now = new Date(),
): Promise<AiUsageReservation> {
  const limit = AI_DAILY_LIMIT[kind]
  const day = aiUsageDay(now)
  const resetsAt = aiUsageResetAt(day)

  const rows = await reserveAiUsageStatement(getDatabase(), ownerId, kind, day, limit)

  const row = rows[0]
  return row
    ? { reserved: true, day, count: row.count, limit, resetsAt }
    : { reserved: false, limit, resetsAt }
}

/**
 * Gives back a reservation whose Gemini call failed. `day` is the day the
 * reservation was made for, so a request that fails after midnight refunds
 * the row it actually used. Never drops below zero.
 */
export async function refundAiUsage(ownerId: string, kind: AiUsageKind, day: string): Promise<void> {
  await getDatabase()
    .update(aiUsage)
    .set({ count: sql`GREATEST(${aiUsage.count} - 1, 0)` })
    .where(and(eq(aiUsage.ownerId, ownerId), eq(aiUsage.day, day), eq(aiUsage.kind, kind)))
}
