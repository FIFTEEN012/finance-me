import { foodPhotoConfidences, type FoodPhotoConfidence } from '@/lib/foodPhoto'

/** One thing bought, as read from a photo. Prices are never guessed. */
export interface PurchasePhotoItem {
  name: string
  quantity: number
  categoryId: string | null
  confidence: FoodPhotoConfidence
}

export const MAX_PURCHASE_ITEMS = 20
export const MAX_PURCHASE_NAME = 80

export const wholeQuantity = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(99, Math.max(1, Math.round(value))) : 1

/** The usable rows of an untrusted `{ items }` reply. */
export function purchaseItemsFrom(raw: unknown): PurchasePhotoItem[] {
  const items = (raw as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  return items
    .flatMap((item): PurchasePhotoItem[] => {
      const { name, quantity, categoryId, confidence } = (item ?? {}) as Record<string, unknown>
      const trimmed = typeof name === 'string' ? name.trim() : ''
      if (!trimmed || trimmed.length > MAX_PURCHASE_NAME) return []
      return [{
        name: trimmed,
        quantity: wholeQuantity(quantity),
        categoryId: typeof categoryId === 'string' && categoryId ? categoryId : null,
        confidence: foodPhotoConfidences.find((c) => c === confidence) ?? 'low',
      }]
    })
    .slice(0, MAX_PURCHASE_ITEMS)
}
