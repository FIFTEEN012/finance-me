import type { Dish } from '@/types'
import { INGREDIENTS } from './ingredients'
import { RECIPES, type Recipe } from './recipes'

const byId = new Map(INGREDIENTS.map((i) => [i.id, i]))

function dishFrom({ id, name, meals, source, items }: Recipe): Dish {
  const used = items.map(([ingredientId, grams]) => {
    const ingredient = byId.get(ingredientId)
    if (!ingredient) throw new Error(`${name}: unknown ingredient ${ingredientId}`)
    return { ingredient, grams }
  })
  const total = (key: 'kcal' | 'proteinG' | 'carbsG' | 'fatG') =>
    Math.round(used.reduce((sum, u) => sum + (u.ingredient.per100g[key] * u.grams) / 100, 0))
  return {
    id,
    name,
    meals,
    source,
    kcal: total('kcal'),
    proteinG: total('proteinG'),
    carbsG: total('carbsG'),
    fatG: total('fatG'),
    tags: [...new Set(used.flatMap((u) => u.ingredient.tags))],
    ...(source === 'home' && { ingredients: used.map((u) => ({ name: u.ingredient.name, grams: u.grams })) }),
  }
}

/** The app's dishes. Their numbers are estimates computed from recipes. */
export const LIBRARY: Dish[] = RECIPES.map(dishFrom)
