import type { Category } from '@/types'

/** Id of the default "ของใช้" expense category (see defaultCategories.ts). */
export const DEFAULT_SUPPLY_CATEGORY_ID = 'cat-expense-10'
export const DEFAULT_SUPPLY_CATEGORY_NAME = 'ของใช้'

/**
 * Is this a Supply Category (an expense Category marked as buying household
 * products)? `markedIds` is the user's marks; null = never set, when only
 * "ของใช้" counts: the default one, or the user's own Category of that name.
 */
export function isSupplyCategory(category: Category | null | undefined, markedIds: string[] | null): boolean {
  if (!category || category.type !== 'EXPENSE') return false
  if (markedIds) return markedIds.includes(category.id)
  return category.id === DEFAULT_SUPPLY_CATEGORY_ID || category.name.trim() === DEFAULT_SUPPLY_CATEGORY_NAME
}

/** The marks after marking or unmarking category `id`. */
export function toggleSupplyCategory(
  categories: Category[],
  markedIds: string[] | null,
  id: string,
  marked: boolean,
): string[] {
  const current = markedIds ?? categories.filter((c) => isSupplyCategory(c, null)).map((c) => c.id)
  const rest = current.filter((other) => other !== id)
  if (!marked) return rest
  return current.includes(id) ? current : [...rest, id]
}
