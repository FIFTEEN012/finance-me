import 'server-only'

import { and, eq, lt, sql } from 'drizzle-orm'
import { getDatabase } from '@/db/client'
import { aiUsage } from '@/db/schema'

/** AI features that spend the owner's Gemini credits. */
export type AiUsageKind = 'coach' | 'food-photo'

/** Requests per Bangkok day: the Coach keeps ADR-0004's 5, a food photo the spec's 10. */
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

/** Epoch ms of the midnight after `day` in Bangkok (UTC+7 all year, so a flat 24 h). */
export function aiUsageResetAt(day: string): number {
  return Date.parse(`${day}T00:00:00+07:00`) + 86_400_000
}

/** Whole seconds until the quota resets; at least 1, since Retry-After must be positive. */
export function retryAfterSeconds(resetsAt: number, now = Date.now()): number {
  return Math.max(1, Math.ceil((resetsAt - now) / 1000))
}

/**
 * Takes one request of `kind` for `ownerId` today. The insert-or-increment carries
 * `WHERE count < limit`, so the database decides atomically whether a unit is left:
 * parallel requests on any instance cannot overdraw. Call {@link refundAiUsage}
 * when the provider call then fails.
 */
export async function reserveAiUsage(
  ownerId: string,
  kind: AiUsageKind,
  now = new Date(),
): Promise<AiUsageReservation> {
  const limit = AI_DAILY_LIMIT[kind]
  const day = aiUsageDay(now)
  const resetsAt = aiUsageResetAt(day)

  const [row] = await getDatabase()
    .insert(aiUsage)
    .values({ ownerId, day, kind, count: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.ownerId, aiUsage.day, aiUsage.kind],
      set: { count: sql`${aiUsage.count} + 1` },
      setWhere: lt(aiUsage.count, limit),
    })
    .returning({ count: aiUsage.count })

  return row
    ? { reserved: true, day, count: row.count, limit, resetsAt }
    : { reserved: false, limit, resetsAt }
}

/**
 * Gives back a reservation whose Gemini call failed. `day` is the day it was taken
 * for, so a request that fails after midnight refunds the row it actually used.
 */
export async function refundAiUsage(ownerId: string, kind: AiUsageKind, day: string): Promise<void> {
  await getDatabase()
    .update(aiUsage)
    .set({ count: sql`GREATEST(${aiUsage.count} - 1, 0)` })
    .where(and(eq(aiUsage.ownerId, ownerId), eq(aiUsage.day, day), eq(aiUsage.kind, kind)))
}
