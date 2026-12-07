import { describe, expect, it } from 'vitest'
import type { Category, RememberedItem } from '@/types'
import type { PurchasePhotoItem } from './purchasePhoto'
import { editRow, purchaseRows, renameRow, rowAmount, rowError, unitPriceOf, type FillContext } from './purchaseDraft'

const category = (id: string, name: string, type: Category['type'] = 'EXPENSE'): Category =>
  ({ id, name, type, icon: 'x', color: '#000', isDefault: false })
const categories = [category('food', 'อาหาร'), category('home', 'ของใช้'), category('pay', 'เงินเดือน', 'INCOME')]
const soap: RememberedItem = { id: 'soap a', name: 'Soap A', unitPrice: 35, categoryId: 'home', trackSupply: false, updatedAt: '2026-12-01T00:00:00Z' }
const ctx: FillContext = { remembered: [soap], categories, supplyCategoryIds: null }
const item = (over: Partial<PurchasePhotoItem> = {}): PurchasePhotoItem =>
  ({ name: 'ขนม', quantity: 1, categoryId: 'food', confidence: 'high', ...over })
const one = (over: Partial<PurchasePhotoItem> = {}, context = ctx) => purchaseRows([item(over)], context)[0]

describe('purchaseRows', () => {
  it('fills a remembered item', () => {
    expect(one({ name: 'Soap A', categoryId: 'food' })).toMatchObject({ unitPrice: '35', categoryId: 'home', trackSupply: false, included: true })
  })

  it('leaves a new item without a price', () => {
    expect(one()).toMatchObject({ unitPrice: '', categoryId: 'food', trackSupply: false })
    expect(one({ categoryId: 'home' }).trackSupply).toBe(true)
  })

  it('falls back when the remembered category is gone', () => {
    const gone = { ...ctx, remembered: [{ ...soap, categoryId: 'deleted' }] }
    expect(one({ name: 'Soap A' }, gone).categoryId).toBe('food')
    expect(one({ name: 'Soap A', categoryId: null }, gone).categoryId).toBe('')
    expect(one({ categoryId: 'pay' }).categoryId).toBe('')
  })

  it('matches names ignoring case and spaces', () => {
    expect(one({ name: ' soap  A ' }).unitPrice).toBe('35')
  })

  it('merges rows with the same name', () => {
    const rows = purchaseRows([item({ quantity: 1 }), item({ quantity: 2, confidence: 'low' })], ctx)
    expect(rows).toMatchObject([{ quantity: 3, confidence: 'low' }])
  })
})

describe('editing a row', () => {
  it('refills only untouched fields on rename', () => {
    const priced = editRow(one(), { unitPrice: '50' }, ctx)
    expect(renameRow(priced, 'Soap A', ctx)).toMatchObject({ name: 'Soap A', unitPrice: '50', categoryId: 'home' })
    expect(renameRow(renameRow(one(), 'Soap A', ctx), 'ของอื่น', ctx)).toMatchObject({ unitPrice: '', categoryId: 'food' })
  })

  it('retracks when the category changes', () => {
    expect(editRow(one(), { categoryId: 'home' }, ctx).trackSupply).toBe(true)
    const chosen = editRow(one(), { trackSupply: false }, ctx)
    expect(editRow(chosen, { categoryId: 'home' }, ctx).trackSupply).toBe(false)
  })

  it('keeps quantity a whole number from 1 to 99', () => {
    expect(editRow(one(), { quantity: 0 }, ctx).quantity).toBe(1)
    expect(editRow(one(), { quantity: 500 }, ctx).quantity).toBe(99)
  })
})

describe('checking a row', () => {
  const priced = (unitPrice: string, quantity = 1) => editRow(one(), { unitPrice, quantity }, ctx)

  it('parses prices', () => {
    expect(unitPriceOf(priced('19.999'))).toBe(20)
    for (const bad of ['0.001', 'abc', '', '-5']) expect(unitPriceOf(priced(bad))).toBeNull()
  })

  it('reports what blocks saving', () => {
    const thai = /[฀-๿]/
    expect(rowError(priced('20'), categories)).toBeNull()
    expect(rowError(renameRow(priced('20'), '  ', ctx), categories)).toMatch(thai)
    expect(rowError(renameRow(priced('20'), 'ก'.repeat(81), ctx), categories)).toMatch(thai)
    expect(rowError(editRow(priced('20'), { categoryId: '' }, ctx), categories)).toMatch(thai)
    expect(rowError(priced(''), categories)).toMatch(thai)
  })

  it('multiplies price by quantity', () => {
    expect(rowAmount(priced('20', 2))).toBe(40)
    expect(rowAmount(priced('0.1', 3))).toBe(0.3)
    expect(rowAmount(priced(''))).toBeNull()
  })
})
