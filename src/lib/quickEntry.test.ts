import { describe, expect, it } from 'vitest'
import type { Category, Transaction, TransactionType } from '@/types'
import {
  buildQuickEntryTransaction,
  mostUsedCategories,
  opensQuickEntry,
  pressAmountKey,
  quickEntryKeyAction,
  wheelLayout,
  HEALTH_ITEMS,
} from './quickEntry'

function cat(id: string, type: TransactionType = 'EXPENSE'): Category {
  return { id, name: id, type, icon: 'circle', color: '#000', isDefault: false }
}

let seq = 0
function tx(categoryId: string, date: string, type: TransactionType = 'EXPENSE'): Transaction {
  seq += 1
  return { id: `t${seq}`, categoryId, type, amount: 10, description: '', date, createdAt: '' }
}

const TODAY = new Date(2026, 10, 30) // 30 Nov 2026

describe('the wheel shows the most-used categories', () => {
  it('orders categories by how many transactions used them', () => {
    const categories = [cat('a'), cat('b'), cat('c')]
    const transactions = [tx('c', '2026-11-29'), tx('c', '2026-11-28'), tx('b', '2026-11-27')]

    expect(mostUsedCategories(categories, transactions, 'EXPENSE', TODAY).map((c) => c.id)).toEqual(['c', 'b', 'a'])
  })

  it('counts only the last 30 days', () => {
    const categories = [cat('a'), cat('b')]
    const transactions = [
      tx('a', '2026-10-31'), // 30 days ago: counts
      tx('b', '2026-10-30'), tx('b', '2026-10-30'), // 31 days ago: too old
    ]

    expect(mostUsedCategories(categories, transactions, 'EXPENSE', TODAY).map((c) => c.id)).toEqual(['a', 'b'])
  })

  it('does not count future-dated transactions', () => {
    const categories = [cat('a'), cat('b')]
    const transactions = [tx('a', '2026-11-30'), tx('b', '2026-12-01'), tx('b', '2026-12-15')]

    expect(mostUsedCategories(categories, transactions, 'EXPENSE', TODAY).map((c) => c.id)).toEqual(['a', 'b'])
  })

  it('shows only categories of the chosen type, ranked by transactions of that type', () => {
    const categories = [cat('food'), cat('salary', 'INCOME'), cat('bonus', 'INCOME')]
    const transactions = [tx('bonus', '2026-11-29', 'INCOME'), tx('food', '2026-11-29')]

    expect(mostUsedCategories(categories, transactions, 'INCOME', TODAY).map((c) => c.id)).toEqual(['bonus', 'salary'])
  })

  it('keeps the category list order with no history, at most 8', () => {
    const categories = 'abcdefghij'.split('').map((id) => cat(id))

    expect(mostUsedCategories(categories, [], 'EXPENSE', TODAY).map((c) => c.id)).toEqual('abcdefgh'.split(''))
  })
})

function typeKeys(keys: string[], start = ''): string {
  return keys.reduce(pressAmountKey, start)
}

describe('typing the Quick Entry amount', () => {
  it('appends digits', () => {
    expect(typeKeys(['1', '2', '5'])).toBe('125')
  })

  it('takes one decimal point, starting "0." when nothing is typed', () => {
    expect(typeKeys(['.', '5'])).toBe('0.5')
    expect(typeKeys(['1', '.', '2', '.'])).toBe('1.2')
  })

  it('stops at two decimals', () => {
    expect(typeKeys(['9', '.', '9', '9', '9'])).toBe('9.99')
  })

  it('backspace removes the last character', () => {
    expect(typeKeys(['8', '5', '.', 'back'])).toBe('85')
    expect(typeKeys(['back'])).toBe('')
  })

  it('replaces a lone leading zero', () => {
    expect(typeKeys(['0', '0', '7'])).toBe('7')
  })

  it('ignores keys that are not digits, "." or backspace', () => {
    expect(typeKeys(['1', 'a', '-', 'e'])).toBe('1')
  })
})

describe('the transaction a Quick Entry saves', () => {
  const coffee: Category = { ...cat('cat-coffee'), name: 'กาแฟ' }

  it('uses the category, amount and date, with the category name as description', () => {
    expect(buildQuickEntryTransaction({ type: 'EXPENSE', category: coffee, amount: '85.5', date: '2026-11-29', note: '' })).toEqual({
      type: 'EXPENSE', categoryId: 'cat-coffee', amount: 85.5, date: '2026-11-29', description: 'กาแฟ',
    })
  })

  it('uses the note as description when one is added', () => {
    const input = buildQuickEntryTransaction({ type: 'EXPENSE', category: coffee, amount: '60', date: '2026-11-30', note: '  ลาเต้เย็น ' })
    expect(input?.description).toBe('ลาเต้เย็น')
  })

  it('is nothing until a category and an amount above 0 are chosen', () => {
    const base = { type: 'EXPENSE' as const, category: coffee, amount: '12', date: '2026-11-30', note: '' }
    expect(buildQuickEntryTransaction({ ...base, category: null })).toBeNull()
    expect(buildQuickEntryTransaction({ ...base, amount: '' })).toBeNull()
    expect(buildQuickEntryTransaction({ ...base, amount: '0.' })).toBeNull()
    expect(buildQuickEntryTransaction({ ...base, amount: '0.00' })).toBeNull()
    expect(buildQuickEntryTransaction({ ...base, amount: '12.' })?.amount).toBe(12)
  })
})

describe('the wheel fits the screen', () => {
  const screens = [
    { name: 'phone 375×667', width: 375, height: 667, anchorBottom: 70 },
    { name: 'small phone 360×640', width: 360, height: 640, anchorBottom: 70 },
    { name: 'desktop 1280×800', width: 1280, height: 800, anchorBottom: 52 },
    { name: 'landscape phone 812×375', width: 812, height: 375, anchorBottom: 70 },
    { name: 'small landscape phone 568×320', width: 568, height: 320, anchorBottom: 70 },
  ]

  for (const screen of screens) {
    const layout = wheelLayout({ count: 9, ...screen })
    const boxes = layout.items.map(({ dx, dy }) => {
      const cx = screen.width / 2 + dx
      const cy = screen.height - screen.anchorBottom - dy
      return { left: cx - layout.itemWidth / 2, right: cx + layout.itemWidth / 2, top: cy - layout.itemHeight / 2, bottom: cy + layout.itemHeight / 2 }
    })

    it(`keeps all 9 items fully on screen without overlapping on a ${screen.name}`, () => {
      expect(boxes).toHaveLength(9)
      for (const b of boxes) {
        expect(b.left).toBeGreaterThanOrEqual(8)
        expect(b.right).toBeLessThanOrEqual(screen.width - 8)
        expect(b.top).toBeGreaterThanOrEqual(0)
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]
          const b = boxes[j]
          const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
          expect(overlap, `items ${i} and ${j} overlap`).toBe(false)
        }
      }
    })

    it(`keeps the type toggle on screen, above the arc, on a ${screen.name}`, () => {
      // Only the รายจ่าย | รายรับ toggle sits above the arc.
      expect(layout.controls.height).toBe(44)
      const controlsTop = screen.height - layout.controls.bottom - layout.controls.height
      const controlsBottom = screen.height - layout.controls.bottom
      expect(controlsTop).toBeGreaterThanOrEqual(0)
      for (const b of boxes) expect(b.top).toBeGreaterThanOrEqual(controlsBottom)
    })

    it(`fits a 12-character Thai word on one label line on a ${screen.name}`, () => {
      // Bold Thai (Anuphan) averages under 0.6em per spacing character.
      expect(layout.itemWidth).toBeGreaterThanOrEqual(12 * 0.6 * layout.label.fontSize)
    })
  }

  it('gives each item room for a readable label on a phone', () => {
    const layout = wheelLayout({ count: 9, width: 360, height: 640, anchorBottom: 70 })
    expect(layout.itemWidth).toBeGreaterThanOrEqual(72)
    expect(layout.label.fontSize).toBeGreaterThanOrEqual(11)
  })

  it('fans from left to right, the first item on the left', () => {
    const { items } = wheelLayout({ count: 9, width: 375, height: 667, anchorBottom: 70 })
    expect(items[0].dx).toBeLessThan(0)
    expect(items[8].dx).toBeGreaterThan(0)
  })
})

describe('desktop keys', () => {
  const key = (k: string, extra: Partial<Parameters<typeof opensQuickEntry>[0]> = {}) => ({ key: k, typing: false, modifier: false, dialogOpen: false, ...extra })

  it('N opens Quick Entry, but not while typing, with a modifier or over another dialog', () => {
    expect(opensQuickEntry(key('n'))).toBe(true)
    expect(opensQuickEntry(key('N'))).toBe(true)
    expect(opensQuickEntry(key('n', { typing: true }))).toBe(false)
    expect(opensQuickEntry(key('n', { modifier: true }))).toBe(false)
    expect(opensQuickEntry(key('n', { dialogOpen: true }))).toBe(false)
    expect(opensQuickEntry(key('m'))).toBe(false)
  })

  const on = (stage: 'wheel' | 'all' | 'amount', k: string, typing = false) => quickEntryKeyAction({ stage, key: k, typing, modifier: false })

  it('on the wheel, 1–8 pick a category and Esc closes', () => {
    expect(on('wheel', '1')).toEqual({ kind: 'pick', index: 0 })
    expect(on('wheel', '8')).toEqual({ kind: 'pick', index: 7 })
    expect(on('wheel', '9')).toBeNull()
    expect(on('wheel', 'Escape')).toEqual({ kind: 'close' })
  })

  it('in the "ทั้งหมด…" list, Esc goes back to the wheel and digits are left to the search box', () => {
    expect(on('all', 'Escape')).toEqual({ kind: 'back' })
    expect(on('all', '1', true)).toBeNull()
  })

  it('on the amount, digits, "." and Backspace type, Enter saves, Esc closes', () => {
    expect(on('amount', '7')).toEqual({ kind: 'press', key: '7' })
    expect(on('amount', '.')).toEqual({ kind: 'press', key: '.' })
    expect(on('amount', 'Backspace')).toEqual({ kind: 'press', key: 'back' })
    expect(on('amount', 'Enter')).toEqual({ kind: 'save' })
    expect(on('amount', 'Escape')).toEqual({ kind: 'close' })
  })

  it('while typing the note, keys go to the note except Enter and Esc', () => {
    expect(on('amount', '7', true)).toBeNull()
    expect(on('amount', 'Backspace', true)).toBeNull()
    expect(on('amount', 'Enter', true)).toEqual({ kind: 'save' })
    expect(on('amount', 'Escape', true)).toEqual({ kind: 'close' })
  })
})

describe('the Health Tab', () => {
  it('offers food, water, a Workout Session, the Move library and a Supply, in that order', () => {
    expect(HEALTH_ITEMS.map((i) => i.id)).toEqual(['food', 'water', 'workout', 'moves', 'supply'])
    expect(HEALTH_ITEMS.map((i) => i.label)).toEqual(['อาหาร แคลอรี่', 'น้ำ', 'ออกกำลังกาย', 'ท่าออกกำลังกาย', 'ของใช้'])
  })

  it('is picked with keys 1–5, like the money wheels', () => {
    const picked = ['1', '2', '3', '4', '5'].map((key) => {
      const action = quickEntryKeyAction({ stage: 'wheel', key, typing: false, modifier: false })
      return action?.kind === 'pick' ? HEALTH_ITEMS[action.index]?.id : null
    })
    expect(picked).toEqual(['food', 'water', 'workout', 'moves', 'supply'])
  })

  for (const screen of [
    { name: 'phone 375×667', width: 375, height: 667, anchorBottom: 70 },
    { name: 'desktop 1280×800', width: 1280, height: 800, anchorBottom: 52 },
  ]) {
    it(`keeps its five items fully on screen without overlapping on a ${screen.name}`, () => {
      const layout = wheelLayout({ count: HEALTH_ITEMS.length, ...screen })
      const lefts = layout.items.map((i) => screen.width / 2 + i.dx - layout.itemWidth / 2)
      for (const left of lefts) {
        expect(left).toBeGreaterThanOrEqual(8)
        expect(left + layout.itemWidth).toBeLessThanOrEqual(screen.width - 8)
      }
      for (let i = 0; i < layout.items.length; i++) {
        for (let j = i + 1; j < layout.items.length; j++) {
          const a = layout.items[i]
          const b = layout.items[j]
          expect(Math.abs(a.dx - b.dx) >= layout.itemWidth || Math.abs(a.dy - b.dy) >= layout.itemHeight).toBe(true)
        }
      }
    })
  }
})
