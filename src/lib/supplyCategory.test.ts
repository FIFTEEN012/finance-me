import { describe, expect, it } from 'vitest'
import type { Category } from '@/types'
import { defaultCategories } from './defaultCategories'
import { isSupplyCategory, toggleSupplyCategory } from './supplyCategory'

const cat = (id: string, name: string, type: Category['type'] = 'EXPENSE'): Category => ({
  id, name, type, icon: 'x', color: '#000', isDefault: false,
})

const supplies = cat('cat-expense-10', 'ของใช้')
const food = cat('cat-expense-1', 'อาหาร')
const mine = cat('own-1', 'ของใช้')
const pets = cat('own-2', 'สัตว์เลี้ยง')

describe('the default "ของใช้" Category', () => {
  it('is among the default expense categories', () => {
    expect(defaultCategories).toContainEqual(expect.objectContaining({ id: 'cat-expense-10', name: 'ของใช้', type: 'EXPENSE' }))
  })
})

describe('which Categories are Supply Categories', () => {
  it('counts only "ของใช้" while nothing was ever marked', () => {
    expect(isSupplyCategory(supplies, null)).toBe(true)
    expect(isSupplyCategory(food, null)).toBe(false)
  })

  it("counts the user's own Category named ของใช้, and the default one after a rename", () => {
    expect(isSupplyCategory(mine, null)).toBe(true)
    expect(isSupplyCategory({ ...supplies, name: 'ของในบ้าน' }, null)).toBe(true)
  })

  it('follows the marks once any were set', () => {
    expect(isSupplyCategory(pets, ['own-2'])).toBe(true)
    expect(isSupplyCategory(supplies, ['own-2'])).toBe(false)
    expect(isSupplyCategory(supplies, [])).toBe(false)
  })

  it('never counts income or transfer categories, or no category', () => {
    expect(isSupplyCategory(cat('i', 'ของใช้', 'INCOME'), null)).toBe(false)
    expect(isSupplyCategory(cat('t', 'ของใช้', 'TRANSFER'), ['t'])).toBe(false)
    expect(isSupplyCategory(undefined, null)).toBe(false)
  })
})

describe('marking and unmarking', () => {
  const all = [food, supplies, pets]

  it('keeps "ของใช้" marked when another Category is marked first', () => {
    expect(toggleSupplyCategory(all, null, 'own-2', true)).toEqual(['cat-expense-10', 'own-2'])
  })

  it('can unmark "ของใช้", leaving none', () => {
    expect(toggleSupplyCategory(all, null, 'cat-expense-10', false)).toEqual([])
  })

  it('marks a Category once and keeps marks of categories this device does not have yet', () => {
    expect(toggleSupplyCategory(all, ['not-here', 'own-2'], 'own-2', true)).toEqual(['not-here', 'own-2'])
  })
})
