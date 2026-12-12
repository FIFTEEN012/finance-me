import { describe, expect, it } from 'vitest'

import { alreadyRecorded, slipFrom } from './slipPhoto'

const today = '2026-12-07'
const good = { amount: 250.5, date: '2026-12-05', name: 'ร้านกาแฟ', categoryId: 'c1' }

describe('slipFrom', () => {
  it('keeps a good reading', () => {
    expect(slipFrom(good, today)).toEqual(good)
  })

  it('is empty for anything that is not a reading', () => {
    for (const raw of [null, 'x', [], {}]) {
      expect(slipFrom(raw, today)).toEqual({ amount: null, date: null, name: '', categoryId: null })
    }
  })

  it('rounds to satang and refuses amounts that cannot be money', () => {
    expect(slipFrom({ amount: 19.999 }).amount).toBe(20)
    for (const amount of [0, -5, 0.001, Number.NaN, Infinity, '100', 1_000_000_000]) {
      expect(slipFrom({ amount }).amount).toBeNull()
    }
  })

  it('turns a Buddhist year into a common one', () => {
    expect(slipFrom({ date: '2569-12-05' }, today).date).toBe('2026-12-05')
  })

  it('drops a date that does not exist, is not a date, or is after today', () => {
    for (const date of ['2026-02-30', '05/12/2026', '', '2026-12-08', 20261205]) {
      expect(slipFrom({ date }, today).date).toBeNull()
    }
  })

  it('removes account, phone and masked numbers from the name', () => {
    expect(slipFrom({ name: 'นายสมชาย ใจดี xxx-x-x1234-x' }).name).toBe('นายสมชาย ใจดี')
    expect(slipFrom({ name: 'พร้อมเพย์ 081-234-5678' }).name).toBe('พร้อมเพย์')
    expect(slipFrom({ name: '1234567890 ร้านป้า' }).name).toBe('ร้านป้า')
  })

  it('leaves short numbers that belong to a shop name', () => {
    expect(slipFrom({ name: '7-Eleven สาขา 12345' }).name).toBe('7-Eleven สาขา 12345')
  })

  it('cuts a very long name', () => {
    expect(slipFrom({ name: 'ก'.repeat(200) }).name).toHaveLength(80)
  })
})

describe('alreadyRecorded', () => {
  const saved = [{ amount: 250.5, date: '2026-12-05', description: 'ร้านกาแฟ' }]

  it('matches the same amount, date and name', () => {
    expect(alreadyRecorded(saved, { amount: 250.5, date: '2026-12-05', description: ' ร้านกาแฟ ' })).toBe(true)
  })

  it('does not match when any of the three differs', () => {
    const entry = { amount: 250.5, date: '2026-12-05', description: 'ร้านกาแฟ' }
    for (const change of [{ amount: 251 }, { date: '2026-12-06' }, { description: 'ร้านข้าว' }]) {
      expect(alreadyRecorded(saved, { ...entry, ...change })).toBe(false)
    }
  })
})
