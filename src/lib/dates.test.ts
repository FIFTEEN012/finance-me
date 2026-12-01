import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isIsoDate } from './dates'

describe('daysBetween / addDays', () => {
  it('counts calendar days across a month boundary', () => {
    expect(daysBetween('2026-10-25', '2026-11-04')).toBe(10)
  })

  it('counts a leap day', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
  })

  it('is zero for the same day', () => {
    expect(daysBetween('2026-11-04', '2026-11-04')).toBe(0)
  })

  it('adds days across a year boundary', () => {
    expect(addDays('2026-12-25', 10)).toBe('2027-01-04')
  })
})

describe('isIsoDate', () => {
  it('accepts real YYYY-MM-DD dates only', () => {
    expect(isIsoDate('2026-12-07')).toBe(true)
    expect(isIsoDate('2028-02-29')).toBe(true)
    for (const bad of ['2026-02-30', '2026-13-01', '7/12/2026', '2026-12-7', '', null, 20261207]) {
      expect(isIsoDate(bad), String(bad)).toBe(false)
    }
  })
})
