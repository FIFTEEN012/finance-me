import { describe, expect, it } from 'vitest'
import { purchaseItemsFrom } from './purchasePhoto'

const row = (over: object = {}) => ({ name: 'สบู่', quantity: 1, categoryId: null, confidence: 'high', ...over })

describe('purchaseItemsFrom', () => {
  it('clamps quantity to a whole number from 1 to 99', () => {
    const q = (quantity: unknown) => purchaseItemsFrom({ items: [row({ quantity })] })[0].quantity
    expect([q(0), q(-3), q(2.6), q(5000), q('x')]).toEqual([1, 1, 3, 99, 1])
  })

  it('drops rows without a name or with a name over 80 characters, and keeps at most 20', () => {
    const items = [row({ name: '  ' }), row({ name: 'ก'.repeat(81) }), ...Array.from({ length: 25 }, (_, i) => row({ name: `ของ ${i}` }))]
    const read = purchaseItemsFrom({ items })
    expect(read).toHaveLength(20)
    expect(read[0].name).toBe('ของ 0')
  })

  it('returns nothing for a reply of the wrong shape', () => {
    expect(purchaseItemsFrom(null)).toEqual([])
    expect(purchaseItemsFrom({ items: 'x' })).toEqual([])
  })
})
