import type { Category, RememberedItem } from '@/types'
import type { FoodPhotoConfidence } from '@/lib/foodPhoto'
import { MAX_PURCHASE_NAME, wholeQuantity, type PurchasePhotoItem } from '@/lib/purchasePhoto'
import { isSupplyCategory } from '@/lib/supplyCategory'
import { productKey } from '@/lib/supplies'

/** One row of a Purchase Draft, as the user is editing it. */
export interface PurchaseRow {
  key: string
  included: boolean
  name: string
  quantity: number
  unitPrice: string
  categoryId: string
  trackSupply: boolean
  confidence: FoodPhotoConfidence
  aiCategoryId: string | null
  /** Fields the user set; renaming the row no longer refills them. */
  edited: { unitPrice?: true; categoryId?: true; trackSupply?: true }
}

export interface FillContext {
  remembered: RememberedItem[]
  categories: Category[]
  supplyCategoryIds: string[] | null
}

const expenseCategory = (categories: Category[], id: string | null | undefined) =>
  categories.find((c) => c.id === id && c.type === 'EXPENSE')

const rememberedFor = (name: string, ctx: FillContext) => ctx.remembered.find((r) => r.id === productKey(name))

const isTracked = (categoryId: string, ctx: FillContext) =>
  isSupplyCategory(expenseCategory(ctx.categories, categoryId), ctx.supplyCategoryIds)

/** What a row of this name starts with. */
function fill(name: string, aiCategoryId: string | null, ctx: FillContext) {
  const known = rememberedFor(name, ctx)
  const categoryId = (expenseCategory(ctx.categories, known?.categoryId) ?? expenseCategory(ctx.categories, aiCategoryId))?.id ?? ''
  return {
    unitPrice: known ? String(known.unitPrice) : '',
    categoryId,
    trackSupply: known ? known.trackSupply : isTracked(categoryId, ctx),
  }
}

export function purchaseRows(
  items: PurchasePhotoItem[],
  ctx: FillContext,
  makeKey: () => string = () => crypto.randomUUID(),
): PurchaseRow[] {
  const merged = new Map<string, PurchasePhotoItem>()
  for (const item of items) {
    const key = productKey(item.name)
    const seen = merged.get(key)
    merged.set(key, seen
      ? {
          ...seen,
          quantity: wholeQuantity(seen.quantity + item.quantity),
          confidence: item.confidence === 'low' ? 'low' : seen.confidence,
        }
      : item)
  }
  return [...merged.values()].map((item) => ({
    key: makeKey(),
    included: true,
    name: item.name,
    quantity: item.quantity,
    confidence: item.confidence,
    aiCategoryId: item.categoryId,
    edited: {},
    ...fill(item.name, item.categoryId, ctx),
  }))
}

export function editRow(
  row: PurchaseRow,
  patch: Partial<Pick<PurchaseRow, 'included' | 'quantity' | 'unitPrice' | 'categoryId' | 'trackSupply'>>,
  ctx: FillContext,
): PurchaseRow {
  const edited = { ...row.edited }
  if (patch.unitPrice !== undefined) edited.unitPrice = true
  if (patch.categoryId !== undefined) edited.categoryId = true
  if (patch.trackSupply !== undefined) edited.trackSupply = true
  const next = { ...row, ...patch, edited }
  if (patch.quantity !== undefined) next.quantity = wholeQuantity(patch.quantity)
  if (patch.categoryId !== undefined && !edited.trackSupply && !rememberedFor(row.name, ctx)) {
    next.trackSupply = isTracked(patch.categoryId, ctx)
  }
  return next
}

export function renameRow(row: PurchaseRow, name: string, ctx: FillContext): PurchaseRow {
  const filled = fill(name, row.aiCategoryId, ctx)
  const categoryId = row.edited.categoryId ? row.categoryId : filled.categoryId
  const trackSupply = rememberedFor(name, ctx)?.trackSupply ?? isTracked(categoryId, ctx)
  return {
    ...row,
    name,
    unitPrice: row.edited.unitPrice ? row.unitPrice : filled.unitPrice,
    categoryId,
    trackSupply: row.edited.trackSupply ? row.trackSupply : trackSupply,
  }
}

const toSatang = (value: number) => Math.round(value * 100) / 100

/** The unit price typed in the row, rounded to two decimals; null unless above zero. */
export function unitPriceOf(row: PurchaseRow): number | null {
  const value = toSatang(Number(row.unitPrice.trim()))
  return Number.isFinite(value) && value > 0 ? value : null
}

export function rowError(row: PurchaseRow, categories: Category[]): string | null {
  const name = row.name.trim()
  if (!name) return 'กรอกชื่อสินค้า'
  if (name.length > MAX_PURCHASE_NAME) return `ชื่อต้องไม่เกิน ${MAX_PURCHASE_NAME} ตัวอักษร`
  if (!expenseCategory(categories, row.categoryId)) return 'เลือกหมวด'
  if (unitPriceOf(row) === null) return 'กรอกราคาต่อชิ้น'
  return null
}

export function rowAmount(row: PurchaseRow): number | null {
  const price = unitPriceOf(row)
  return price === null ? null : toSatang(price * row.quantity)
}
