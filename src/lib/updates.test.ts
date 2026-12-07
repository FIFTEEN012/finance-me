import { describe, expect, it } from 'vitest'
import { UPDATES, hasUnseen } from './updates'

const list = [
  { id: '2026-12-07', date: '2026-12-07', title: 'ใหม่', items: ['ก'] },
  { id: '2026-12-05', date: '2026-12-05', title: 'เก่า', items: ['ข'] },
]

describe('hasUnseen', () => {
  it('is true for a user who has seen nothing, or only an older update', () => {
    expect(hasUnseen(list, null)).toBe(true)
    expect(hasUnseen(list, '2026-12-05')).toBe(true)
  })

  it('is false once the newest is seen, and on an older app than the one that was read', () => {
    expect(hasUnseen(list, '2026-12-07')).toBe(false)
    expect(hasUnseen(list, '2026-12-09')).toBe(false)
  })

  it('is false when there are no updates', () => {
    expect(hasUnseen([], null)).toBe(false)
  })
})

describe('UPDATES', () => {
  it('is newest first with ids that never repeat', () => {
    const ids = UPDATES.map((u) => u.id)
    expect(ids).toEqual([...new Set(ids)].sort().reverse())
  })
})
