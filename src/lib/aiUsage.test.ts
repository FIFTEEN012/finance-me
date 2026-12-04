import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { aiUsageDay, aiUsageResetAt, retryAfterSeconds } from '@/lib/aiUsage'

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
