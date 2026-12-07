import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RememberedItem } from '@/types'
import { readPurchasePhoto, rememberedNames } from './purchasePhotoClient'

const photo = () => new File([new Uint8Array([1, 2, 3])], 'bag.png', { type: 'image/png' })
const input = { names: ['สบู่'], categories: [{ id: 'c1', name: 'ของใช้' }] }
const respond = (body: object, status = 200) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

describe('readPurchasePhoto', () => {
  it('sends the photo, names and categories and returns the rows', async () => {
    const item = { name: 'สบู่', quantity: 1, categoryId: 'c1', confidence: 'high' }
    const fetch = respond({ items: [item] })
    await expect(readPurchasePhoto(photo(), input)).resolves.toEqual([item])
    const [url, init] = fetch.mock.calls[0]
    const form = init.body as FormData
    expect(url).toBe('/api/supplies/parse-purchase-photo')
    expect(form.get('image')).toBeInstanceOf(File)
    expect(JSON.parse(String(form.get('names')))).toEqual(input.names)
    expect(JSON.parse(String(form.get('categories')))).toEqual(input.categories)
  })

  it('throws the server message', async () => {
    respond({ error: 'โควตาเต็ม' }, 429)
    await expect(readPurchasePhoto(photo(), input)).rejects.toThrow('โควตาเต็ม')
  })

  it('refuses unsupported or oversized files without sending them', async () => {
    const fetch = respond({ items: [] })
    await expect(readPurchasePhoto(new File(['x'], 'a.txt', { type: 'text/plain' }), input)).rejects.toThrow()
    const huge = new File([new Uint8Array(12 * 1024 * 1024 + 1)], 'huge.png', { type: 'image/png' })
    await expect(readPurchasePhoto(huge, input)).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('rememberedNames', () => {
  it('lists the newest first, at most 200', () => {
    const items: RememberedItem[] = Array.from({ length: 250 }, (_, i) => ({
      id: `n${i}`, name: `n${i}`, unitPrice: 1, categoryId: 'c', trackSupply: false,
      updatedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    }))
    const names = rememberedNames(items)
    expect(names).toHaveLength(200)
    expect([names[0], names[199]]).toEqual(['n249', 'n50'])
  })
})
