import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { createDatabaseClient } from '@/db/client'
import {
  AI_DAILY_LIMIT,
  aiUsageDay,
  aiUsageResetAt,
  reserveAiUsageStatement,
  retryAfterSeconds,
} from '@/lib/aiUsage'

/** A Drizzle client that opens no connection until a query actually runs. */
function statementSql() {
  const database = createDatabaseClient('postgresql://quota:quota@127.0.0.1:1/quota_test')
  return reserveAiUsageStatement(database, 'owner-1', 'coach', '2026-12-04', AI_DAILY_LIMIT.coach)
    .toSQL()
    .sql.replaceAll(/\s+/g, ' ')
}

describe('AI usage day', () => {
  it('uses the Bangkok calendar day, not the server clock day', () => {
    expect(aiUsageDay(new Date('2026-12-04T16:59:59Z'))).toBe('2026-12-04')
    expect(aiUsageDay(new Date('2026-12-04T17:00:00Z'))).toBe('2026-12-05')
  })

  it('resets at the next Bangkok midnight', () => {
    expect(aiUsageResetAt('2026-12-04')).toBe(Date.parse('2026-12-05T00:00:00+07:00'))
    expect(aiUsageResetAt('2026-12-31')).toBe(Date.parse('2027-01-01T00:00:00+07:00'))
  })
})

describe('AI quota retry hint', () => {
  it('counts whole seconds to the reset, never less than one', () => {
    const reset = Date.parse('2026-12-05T00:00:00+07:00')

    expect(retryAfterSeconds(reset, reset - 90_000)).toBe(90)
    expect(retryAfterSeconds(reset, reset - 1_500)).toBe(2)
    // A reset time already past still yields a usable Retry-After.
    expect(retryAfterSeconds(reset, reset + 60_000)).toBe(1)
  })
})

describe('AI usage reservation statement', () => {
  it('inserts or bumps the count, but never past the limit', () => {
    const sql = statementSql()

    expect(sql).toMatch(/insert into "ai_usage"/i)
    expect(sql).toMatch(/on conflict \("owner_id","day","kind"\) do update set/i)
    expect(sql).toMatch(/"count" = "ai_usage"\."count" \+ 1/i)
    expect(sql).toMatch(/where "ai_usage"\."count" < /i)
    expect(sql).toMatch(/returning "count"/i)
  })

  it('carries the daily limit as a bound parameter, not as interpolated text', () => {
    const database = createDatabaseClient('postgresql://quota:quota@127.0.0.1:1/quota_test')
    const query = reserveAiUsageStatement(database, 'owner-1', 'coach', '2026-12-04', 7).toSQL()

    expect(query.params.at(-1)).toBe(7)
    expect(query.sql).not.toContain('< 7')
  })
})
