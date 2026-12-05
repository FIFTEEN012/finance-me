import { beforeEach, describe, expect, it } from 'vitest'
import { useSupplyStore } from './useSupplyStore'
import { useTransactionStore } from './useTransactionStore'

const soap = { name: 'สบู่', startDate: '2026-12-05' }

function addSupplyExpense(amount = 200) {
  return useTransactionStore.getState().addTransaction({
    type: 'EXPENSE', categoryId: 'cat-expense-10', amount, description: 'ของใช้', date: '2026-12-05',
  })
}

const links = () => useSupplyStore.getState().items.map((i) => i.supplyExpenseId)

beforeEach(() => {
  useSupplyStore.setState({ items: [] })
  useTransactionStore.setState({ transactions: [] })
})

describe('Supply Expense with Supplies', () => {
  it('links every Supply added for it', () => {
    const expenseId = addSupplyExpense()

    const a = useSupplyStore.getState().addItemForExpense(expenseId, soap)
    const b = useSupplyStore.getState().addItemForExpense(expenseId, { ...soap, name: 'ยาสีฟัน' })

    expect(useSupplyStore.getState().items.map((i) => i.id)).toEqual([a, b])
    expect(links()).toEqual([expenseId, expenseId])
  })

  it('keeps the link when the Supply is edited or finished', () => {
    const expenseId = addSupplyExpense()
    const id = useSupplyStore.getState().addItemForExpense(expenseId, soap)

    useSupplyStore.getState().updateItem(id, { ...soap, name: 'สบู่เหลว' })
    useSupplyStore.getState().markFinished(id, '2026-12-09')

    expect(links()).toEqual([expenseId])
  })

  it('does not copy the link to a Supply bought again', () => {
    const expenseId = addSupplyExpense()
    const id = useSupplyStore.getState().addItemForExpense(expenseId, soap)

    useSupplyStore.getState().restock(id)

    expect(links()).toEqual([expenseId, undefined])
  })
})

describe('deleting either side only unlinks', () => {
  it('deleting the Supply Expense keeps its Supplies, unlinked', () => {
    const expenseId = addSupplyExpense()
    useSupplyStore.getState().addItemForExpense(expenseId, soap)

    useTransactionStore.getState().deleteTransaction(expenseId)

    expect(useSupplyStore.getState().items).toMatchObject([{ name: 'สบู่' }])
    expect(links()).toEqual([undefined])
  })

  it('deleting several expenses at once unlinks their Supplies only', () => {
    const [a, b, keep] = [addSupplyExpense(), addSupplyExpense(), addSupplyExpense()]
    for (const id of [a, b, keep]) useSupplyStore.getState().addItemForExpense(id, soap)

    useTransactionStore.getState().deleteTransactions([a, b])

    expect(links()).toEqual([undefined, undefined, keep])
  })

  it('deleting a Supply keeps the Supply Expense', () => {
    const expenseId = addSupplyExpense()
    const id = useSupplyStore.getState().addItemForExpense(expenseId, soap)

    useSupplyStore.getState().deleteItem(id)

    expect(useTransactionStore.getState().transactions.map((t) => t.id)).toEqual([expenseId])
  })

  it('splitting the expense moves the link to the first part', () => {
    const expenseId = addSupplyExpense()
    useSupplyStore.getState().addItemForExpense(expenseId, soap)

    const [first] = useTransactionStore.getState().splitTransaction(expenseId, [
      { categoryId: 'cat-expense-10', amount: 150, description: 'a' },
      { categoryId: 'cat-expense-1', amount: 50, description: 'b' },
    ])

    expect(links()).toEqual([first])
  })
})
