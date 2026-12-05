import { beforeEach, describe, expect, it } from 'vitest'
import type { Category } from '@/types'
import { useTransactionStore } from '@/store/useTransactionStore'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useSupplyStore } from '@/store/useSupplyStore'
import { useSupplyCategoryStore } from '@/store/useSupplyCategoryStore'
import { saveQuickEntry } from './saveQuickEntry'

const food: Category = { id: 'cat-expense-1', name: 'อาหาร', type: 'EXPENSE', icon: 'utensils', color: '#f00', isDefault: true }
const travel: Category = { id: 'cat-expense-2', name: 'เดินทาง', type: 'EXPENSE', icon: 'car', color: '#00f', isDefault: true, isFood: false }

beforeEach(() => {
  useTransactionStore.setState({ transactions: [] })
  useNutritionStore.setState({ food: [], water: [], exercise: [], profile: null })
  useSupplyStore.setState({ items: [] })
  useSupplyCategoryStore.setState({ markedIds: null })
})

describe('saving a Quick Entry', () => {
  it('adds one transaction for the category, amount and date', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '45.5', date: '2026-11-29', note: '' })

    const transactions = useTransactionStore.getState().transactions
    expect(transactions).toHaveLength(1)
    expect(transactions[0]).toMatchObject({
      id: saved.id, type: 'EXPENSE', categoryId: 'cat-expense-2', amount: 45.5, date: '2026-11-29', description: 'เดินทาง',
    })
  })

  it('says what was saved', () => {
    expect(saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '1250', date: '2026-11-30', note: '' }).message).toBe('บันทึก เดินทาง ฿1,250.00 แล้ว')
    expect(saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '85.5', date: '2026-11-30', note: '' }).message).toBe('บันทึก เดินทาง ฿85.50 แล้ว')
  })

  it('saves nothing without an amount above 0', () => {
    expect(() => saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '0', date: '2026-11-30', note: '' })).toThrow()
    expect(useTransactionStore.getState().transactions).toHaveLength(0)
  })
})

describe('undoing a Quick Entry', () => {
  it('deletes the saved transaction only', () => {
    const keep = useTransactionStore.getState().addTransaction({ type: 'EXPENSE', categoryId: 'cat-expense-2', amount: 10, description: 'x', date: '2026-11-28' })
    const saved = saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '45', date: '2026-11-29', note: '' })

    saved.undo()

    expect(useTransactionStore.getState().transactions.map((t) => t.id)).toEqual([keep])
  })

  it('confirms the undo', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '45', date: '2026-11-29', note: '' })

    expect(saved.undo()).toEqual({ undone: true, message: 'ยกเลิกรายการแล้ว' })
  })

  it('says so when the transaction is already gone', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '45', date: '2026-11-29', note: '' })
    useTransactionStore.getState().deleteTransaction(saved.id)

    expect(saved.undo()).toEqual({ undone: false, message: 'รายการนี้ถูกลบไปแล้ว' })
  })
})

describe('Quick Entry in a Food Category', () => {
  it('offers to add Food Entries, linked to the Food Expense on its date', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: food, amount: '60', date: '2026-11-29', note: '' })

    expect(saved.addFood).toBeDefined()
    saved.addFood!([{ name: 'ข้าวมันไก่', kcal: 600, meal: 'lunch' }])

    expect(useNutritionStore.getState().food).toMatchObject([
      { name: 'ข้าวมันไก่', kcal: 600, meal: 'lunch', date: '2026-11-29', foodExpenseId: saved.id },
    ])
  })

  it('does not offer it for other categories', () => {
    expect(saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '60', date: '2026-11-29', note: '' }).addFood).toBeUndefined()
  })
})

describe('undoing a Quick Entry with food added', () => {
  it('removes the Food Entries added through Quick Entry with the Food Expense', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: food, amount: '60', date: '2026-11-29', note: '' })
    saved.addFood!([{ name: 'ข้าวมันไก่', kcal: 600, meal: 'lunch' }])

    saved.undo()

    expect(useTransactionStore.getState().transactions).toHaveLength(0)
    expect(useNutritionStore.getState().food).toHaveLength(0)
  })

  it('keeps other Food Entries linked to it, unlinked', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: food, amount: '60', date: '2026-11-29', note: '' })
    saved.addFood!([{ name: 'ข้าวมันไก่', kcal: 600, meal: 'lunch' }])
    useNutritionStore.getState().addFoodForExpense(saved.id, [{ name: 'ชาเย็น', kcal: 200, meal: 'snack', date: '2026-11-29' }])

    saved.undo()

    const left = useNutritionStore.getState().food
    expect(left).toHaveLength(1)
    expect(left[0].name).toBe('ชาเย็น')
    expect(left[0].foodExpenseId).toBeUndefined()
  })

  it('refuses to add food once the Food Expense is gone', () => {
    const saved = saveQuickEntry({ type: 'EXPENSE', category: food, amount: '60', date: '2026-11-29', note: '' })
    saved.undo()

    expect(() => saved.addFood!([{ name: 'ข้าวมันไก่', kcal: 600, meal: 'lunch' }])).toThrow('รายการนี้ถูกลบไปแล้ว')
    expect(useNutritionStore.getState().food).toHaveLength(0)
  })
})

const household: Category = { id: 'cat-expense-10', name: 'ของใช้', type: 'EXPENSE', icon: 'ShoppingBag', color: '#14b8a6', isDefault: true }
const paste = { name: 'ยาสีฟัน', startDate: '2026-11-29', price: 89 }

const saveHousehold = (amount = '200') => saveQuickEntry({ type: 'EXPENSE', category: household, amount, date: '2026-11-29', note: '' })
const supplies = () => useSupplyStore.getState().items

describe('Quick Entry in a Supply Category', () => {
  it('offers to add Supplies, several linked to the one Supply Expense', () => {
    const saved = saveHousehold()

    saved.supply!.add(paste)
    saved.supply!.add({ ...paste, name: 'สบู่', price: 40 })

    expect(supplies()).toMatchObject([
      { name: 'ยาสีฟัน', price: 89, supplyExpenseId: saved.id },
      { name: 'สบู่', price: 40, supplyExpenseId: saved.id },
    ])
  })

  it('does not offer it for other categories, or for income', () => {
    expect(saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '60', date: '2026-11-29', note: '' }).supply).toBeUndefined()
    useSupplyCategoryStore.setState({ markedIds: ['salary'] })
    const salary: Category = { ...household, id: 'salary', type: 'INCOME' }
    expect(saveQuickEntry({ type: 'INCOME', category: salary, amount: '60', date: '2026-11-29', note: '' }).supply).toBeUndefined()
  })

  it("follows the user's marks", () => {
    useSupplyCategoryStore.setState({ markedIds: [travel.id] })

    expect(saveQuickEntry({ type: 'EXPENSE', category: travel, amount: '60', date: '2026-11-29', note: '' }).supply).toBeDefined()
    expect(saveHousehold().supply).toBeUndefined()
  })

  it('starts the first Supply at the whole amount, on the expense date', () => {
    expect(saveHousehold().supply!.defaults()).toEqual({ startDate: '2026-11-29', price: 200 })
  })

  it('starts the next one at what is not yet on a Supply', () => {
    const saved = saveHousehold()
    saved.supply!.add(paste)
    expect(saved.supply!.defaults().price).toBe(111)

    saved.supply!.add({ ...paste, price: 111 })
    expect(saved.supply!.defaults().price).toBeUndefined()
  })

  it('adds nothing once the Supply Expense is gone', () => {
    const saved = saveHousehold()
    useTransactionStore.getState().deleteTransaction(saved.id)

    expect(() => saved.supply!.add(paste)).toThrow('รายการนี้ถูกลบไปแล้ว')
    expect(supplies()).toHaveLength(0)
  })
})

describe('undoing a Quick Entry with Supplies added', () => {
  it('removes the Supplies added from it with the Supply Expense', () => {
    const saved = saveHousehold()
    saved.supply!.add(paste)

    saved.undo()

    expect(useTransactionStore.getState().transactions).toHaveLength(0)
    expect(supplies()).toHaveLength(0)
  })

  it('keeps other Supplies linked to it, unlinked', () => {
    const saved = saveHousehold()
    saved.supply!.add(paste)
    useSupplyStore.getState().addItemForExpense(saved.id, { ...paste, name: 'แชมพู' })

    saved.undo()

    expect(supplies()).toMatchObject([{ name: 'แชมพู' }])
    expect(supplies()[0].supplyExpenseId).toBeUndefined()
  })

  it('keeps the Supplies when the Supply Expense is deleted instead', () => {
    const saved = saveHousehold()
    saved.supply!.add(paste)

    useTransactionStore.getState().deleteTransaction(saved.id)

    expect(saved.undo()).toEqual({ undone: false, message: 'รายการนี้ถูกลบไปแล้ว' })
    expect(supplies()).toMatchObject([{ name: 'ยาสีฟัน' }])
    expect(supplies()[0].supplyExpenseId).toBeUndefined()
  })
})
