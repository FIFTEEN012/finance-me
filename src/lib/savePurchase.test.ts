import { beforeEach, describe, expect, it } from 'vitest'
import type { Category } from '@/types'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useRememberedItemStore } from '@/store/useRememberedItemStore'
import { useSupplyStore } from '@/store/useSupplyStore'
import { useTransactionStore } from '@/store/useTransactionStore'
import type { PurchaseRow } from './purchaseDraft'
import { savePurchase } from './savePurchase'

const categories: Category[] = [
  { id: 'cat-expense-1', name: 'อาหาร', type: 'EXPENSE', icon: 'x', color: '#000', isDefault: true },
  { id: 'cat-expense-10', name: 'ของใช้', type: 'EXPENSE', icon: 'x', color: '#000', isDefault: true },
]
const row = (over: Partial<PurchaseRow> = {}): PurchaseRow => ({
  key: crypto.randomUUID(), included: true, name: 'ขนม', quantity: 1, unitPrice: '20', categoryId: 'cat-expense-1',
  trackSupply: false, confidence: 'high', aiCategoryId: null, edited: {}, ...over,
})
const DATE = '2026-12-07'
const save = (...rows: PurchaseRow[]) => savePurchase(rows, DATE, categories)

const expenses = () => useTransactionStore.getState().transactions
const supplies = () => useSupplyStore.getState().items
const remembered = () => useRememberedItemStore.getState().items

beforeEach(() => {
  useTransactionStore.setState({ transactions: [] })
  useNutritionStore.setState({ food: [], water: [], exercise: [], profile: null })
  useSupplyStore.setState({ items: [] })
  useRememberedItemStore.setState({ items: [] })
})

describe('saving a Purchase Draft', () => {
  it('saves one expense per row', () => {
    const saved = save(row({ quantity: 2 }), row({ name: 'น้ำ' }))
    expect(expenses()).toHaveLength(2)
    expect(expenses().find((t) => t.description === 'ขนม ×2')).toMatchObject({ type: 'EXPENSE', amount: 40, date: DATE, categoryId: 'cat-expense-1' })
    expect(expenses().some((t) => t.description === 'น้ำ')).toBe(true)
    expect(saved.message).toBe('บันทึกของที่ซื้อ 2 รายการแล้ว')
  })

  it('adds one Supply per unit when tracked', () => {
    save(row({ name: 'น้ำยาล้างจาน', quantity: 2, categoryId: 'cat-expense-10', trackSupply: true }))
    expect(supplies()).toHaveLength(2)
    expect(supplies()[0]).toMatchObject({ name: 'น้ำยาล้างจาน', price: 20, startDate: DATE, shape: 'bottle', supplyExpenseId: expenses()[0].id })
    expect(supplies()[0].quantity).toBeUndefined()
  })

  it('adds no Supply or Food Entry when not tracked, even in a Food Category', () => {
    save(row())
    expect(supplies()).toEqual([])
    expect(useNutritionStore.getState().food).toEqual([])
  })

  it('remembers only included rows, the lower row winning', () => {
    save(row({ unitPrice: '20' }), row({ unitPrice: '25' }), row({ name: 'ไม่เอา', included: false }))
    expect(expenses()).toHaveLength(2)
    expect(remembered()).toMatchObject([{ id: 'ขนม', unitPrice: 25, categoryId: 'cat-expense-1', trackSupply: false }])
  })

  it('saves nothing when any row or the date is invalid', () => {
    expect(() => save(row(), row({ unitPrice: '' }))).toThrow()
    expect(() => savePurchase([row()], '', categories)).toThrow()
    expect(() => save(row({ included: false }))).toThrow()
    expect(expenses()).toEqual([])
    expect(supplies()).toEqual([])
    expect(remembered()).toEqual([])
  })
})

describe('undoing a Purchase Draft', () => {
  it('removes the expenses and Supplies and restores remembered items', () => {
    useRememberedItemStore.getState().remember({ name: 'ขนม', unitPrice: 10, categoryId: 'cat-expense-1', trackSupply: false })
    const before = remembered()
    const saved = save(row(), row({ name: 'สบู่', trackSupply: true }))
    expect(saved.undo()).toEqual({ undone: true, message: 'ยกเลิกรายการแล้ว' })
    expect(expenses()).toEqual([])
    expect(supplies()).toEqual([])
    expect(remembered()).toEqual(before)
  })

  it('keeps a remembered item changed since', async () => {
    const saved = save(row())
    await new Promise((resolve) => setTimeout(resolve, 5))
    useRememberedItemStore.getState().remember({ name: 'ขนม', unitPrice: 99, categoryId: 'cat-expense-1', trackSupply: false })
    saved.undo()
    expect(remembered()).toMatchObject([{ unitPrice: 99 }])
  })

  it('says so when everything is already gone', () => {
    const saved = save(row())
    useTransactionStore.getState().deleteTransaction(expenses()[0].id)
    expect(saved.undo()).toEqual({ undone: false, message: 'รายการนี้ถูกลบไปแล้ว' })
  })
})
