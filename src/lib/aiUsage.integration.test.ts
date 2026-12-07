import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock('@/db/client', () => ({ getDatabase: () => holder.db }))

import { eq } from 'drizzle-orm'
import { aiUsage } from '@/db/schema'
import { AI_DAILY_LIMIT, aiUsageResetAt, refundAiUsage, reserveAiUsage } from '@/lib/aiUsage'
import { createTestDb, insertUser, integrationDbUrl, type TestDb } from '@/test/pgTestDb'

const ALICE = 'user-alice'
const BOB = 'user-bob'
const NOON = new Date('2026-12-04T12:00:00+07:00')

describe.skipIf(!integrationDbUrl())('AI daily quota (real Postgres)', () => {
  let t: TestDb | undefined

  beforeAll(() => {
    process.env.DATABASE_URL = integrationDbUrl()
  })

  beforeEach(async () => {
    if (t) await t.close()
    t = await createTestDb()
    holder.db = t.db
    await insertUser(t.db, ALICE)
    await insertUser(t.db, BOB)
  })

  afterAll(async () => {
    if (t) await t.close()
  })

  it('reserves at most the daily limit and reports when it resets', async () => {
    const limit = AI_DAILY_LIMIT.coach
    for (let i = 1; i <= limit; i++) {
      const reservation = await reserveAiUsage(ALICE, 'coach', NOON)
      expect(reservation).toEqual({
        reserved: true,
        day: '2026-12-04',
        count: i,
        limit,
        resetsAt: aiUsageResetAt('2026-12-04'),
      })
    }

    const exhausted = await reserveAiUsage(ALICE, 'coach', NOON)
    expect(exhausted.reserved).toBe(false)
    expect(exhausted.limit).toBe(limit)
    expect(exhausted.resetsAt).toBe(Date.parse('2026-12-05T00:00:00+07:00'))

    const [row] = await t!.db.select().from(aiUsage).where(eq(aiUsage.ownerId, ALICE))
    expect(row).toMatchObject({ day: '2026-12-04', kind: 'coach', count: limit })
  })

  it('keeps kinds, users and Bangkok days apart', async () => {
    await reserveAiUsage(ALICE, 'coach', NOON)
    await reserveAiUsage(ALICE, 'coach', NOON)

    // A photo read does not spend the Coach quota.
    expect(await reserveAiUsage(ALICE, 'food-photo', NOON)).toMatchObject({ reserved: true, count: 1 })
    // Another account has its own rows.
    expect(await reserveAiUsage(BOB, 'coach', NOON)).toMatchObject({ reserved: true, count: 1 })
    // 00:30 in Bangkok is still 17:30 UTC the previous day, and a new quota day.
    expect(await reserveAiUsage(ALICE, 'coach', new Date('2026-12-04T17:30:00Z'))).toMatchObject({
      reserved: true,
      day: '2026-12-05',
      count: 1,
    })

    const rows = await t!.db.select().from(aiUsage).where(eq(aiUsage.ownerId, ALICE))
    expect(rows.map((row) => [row.day, row.kind, row.count]).sort()).toEqual([
      ['2026-12-04', 'coach', 2],
      ['2026-12-04', 'food-photo', 1],
      ['2026-12-05', 'coach', 1],
    ])
  })

  it('gives a reserved unit back on refund and never goes below zero', async () => {
    await reserveAiUsage(ALICE, 'coach', NOON)
    const second = await reserveAiUsage(ALICE, 'coach', NOON)
    expect(second).toMatchObject({ reserved: true, day: '2026-12-04', count: 2 })

    await refundAiUsage(ALICE, 'coach', '2026-12-04')
    expect(await reserveAiUsage(ALICE, 'coach', NOON)).toMatchObject({ reserved: true, count: 2 })

    await refundAiUsage(ALICE, 'coach', '2026-12-04')
    await refundAiUsage(ALICE, 'coach', '2026-12-04')
    await refundAiUsage(ALICE, 'coach', '2026-12-04')
    await refundAiUsage(BOB, 'coach', '2026-12-04') // no row for Bob yet

    const [row] = await t!.db.select().from(aiUsage).where(eq(aiUsage.ownerId, ALICE))
    expect(row.count).toBe(0)
    expect(await t!.db.select().from(aiUsage).where(eq(aiUsage.ownerId, BOB))).toEqual([])
  })

  it('reserves atomically when requests race for the last units', async () => {
    const attempts = await Promise.all(
      Array.from({ length: 12 }, () => reserveAiUsage(ALICE, 'coach', NOON)),
    )
    expect(attempts.filter((result) => result.reserved)).toHaveLength(AI_DAILY_LIMIT.coach)

    const [row] = await t!.db.select().from(aiUsage).where(eq(aiUsage.ownerId, ALICE))
    expect(row.count).toBe(AI_DAILY_LIMIT.coach)
  })
})
