import { beforeEach, describe, expect, it } from 'vitest'
import { useRememberedItemStore } from './useRememberedItemStore'

beforeEach(() => useRememberedItemStore.setState({ items: [] }))

describe('useRememberedItemStore', () => {
  it('keeps one record per product name, ignoring case and spaces', () => {
    const { remember } = useRememberedItemStore.getState()
    remember({ name: 'Soap  A', unitPrice: 20, categoryId: 'c1', trackSupply: true })
    remember({ name: ' soap a ', unitPrice: 25, categoryId: 'c1', trackSupply: false })
    expect(useRememberedItemStore.getState().items).toMatchObject([{ id: 'soap a', unitPrice: 25, trackSupply: false }])
  })

  it('forgets a record, and restores one exactly as it was', () => {
    useRememberedItemStore.getState().remember({ name: 'สบู่', unitPrice: 20, categoryId: 'c1', trackSupply: true })
    const [before] = useRememberedItemStore.getState().items
    useRememberedItemStore.getState().forget(before.id)
    expect(useRememberedItemStore.getState().items).toEqual([])
    useRememberedItemStore.getState().restore(before)
    expect(useRememberedItemStore.getState().items).toEqual([before])
  })
})
