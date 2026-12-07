import type { RememberedItem } from '@/types'
import { preparePhoto } from '@/lib/foodPhotoClient'
import { purchaseItemsFrom, type PurchasePhotoItem } from '@/lib/purchasePhoto'

/** Server route that turns a photo of purchases into rows. The photo is not stored. */
export const PURCHASE_PHOTO_ROUTE = '/api/supplies/parse-purchase-photo'

const MAX_NAMES = 200

/** Names to offer the AI, the most recently confirmed first. */
export function rememberedNames(items: RememberedItem[]): string[] {
  return [...items]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_NAMES)
    .map((item) => item.name)
}

/** The rows read from the photo (possibly none). Throws an Error with a Thai message on any failure. */
export async function readPurchasePhoto(
  file: File,
  input: { names: string[]; categories: { id: string; name: string }[] },
  signal?: AbortSignal,
): Promise<PurchasePhotoItem[]> {
  const form = new FormData()
  form.append('image', await preparePhoto(file))
  form.append('names', JSON.stringify(input.names))
  form.append('categories', JSON.stringify(input.categories))
  const response = await fetch(PURCHASE_PHOTO_ROUTE, { method: 'POST', body: form, signal })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'อ่านรูปไม่สำเร็จ')
  return purchaseItemsFrom(result)
}
