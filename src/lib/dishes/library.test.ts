import { describe, expect, it } from 'vitest'
import { INGREDIENTS } from './ingredients'
import { RECIPES } from './recipes'
import { LIBRARY } from './library'

const byId = new Map(INGREDIENTS.map((i) => [i.id, i]))
const MAINS = ['breakfast', 'lunch', 'dinner'] as const

describe('dish library', () => {
  it('has at least 60 dishes with unique ids and names', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(60)
    expect(new Set(LIBRARY.map((d) => d.id)).size).toBe(LIBRARY.length)
    expect(new Set(LIBRARY.map((d) => d.name)).size).toBe(LIBRARY.length)
  })

  it('computes every dish from ingredients that cite a USDA food', () => {
    for (const recipe of RECIPES) {
      for (const [id, grams] of recipe.items) {
        expect(byId.get(id)?.fdcId, `${recipe.name}: ${id}`).toBeGreaterThan(0)
        expect(grams).toBeGreaterThan(0)
      }
    }
    for (const dish of LIBRARY) {
      expect(dish.meals.length, dish.name).toBeGreaterThan(0)
      expect(dish.kcal, dish.name).toBeGreaterThan(0)
    }
  })

  it('keeps energy consistent with protein, carbs and fat', () => {
    for (const d of LIBRARY) {
      const fromMacros = 4 * d.proteinG + 4 * d.carbsG + 9 * d.fatG
      expect(Math.abs(fromMacros - d.kcal) / d.kcal, d.name).toBeLessThanOrEqual(0.2)
    }
  })

  it('covers every main meal bought and home-made, plus snacks', () => {
    for (const meal of MAINS) {
      for (const source of ['bought', 'home'] as const) {
        const count = LIBRARY.filter((d) => d.source === source && d.meals.includes(meal)).length
        expect(count, `${meal} ${source}`).toBeGreaterThanOrEqual(5)
      }
    }
    expect(LIBRARY.filter((d) => d.meals.includes('snack')).length).toBeGreaterThanOrEqual(8)
  })

  it('has no main-meal dish under 250 kcal', () => {
    for (const d of LIBRARY.filter((d) => MAINS.some((m) => d.meals.includes(m)))) {
      expect(d.kcal, d.name).toBeGreaterThanOrEqual(250)
    }
  })

  it('tags a dish with everything its ingredients carry, hidden sauces included', () => {
    const using = (id: string) => RECIPES.filter((r) => r.items.some(([i]) => i === id))
    for (const [ingredient, tag] of [['oyster-sauce', 'seafood'], ['soy-sauce', 'gluten'], ['fish-sauce', 'seafood'], ['curry-paste', 'seafood']] as const) {
      expect(using(ingredient).length, ingredient).toBeGreaterThan(0)
      for (const r of using(ingredient)) {
        expect(LIBRARY.find((d) => d.id === r.id)?.tags, r.name).toContain(tag)
      }
    }
  })

  it('lists ingredients only for home-made dishes', () => {
    for (const d of LIBRARY) expect(Boolean(d.ingredients), d.name).toBe(d.source === 'home')
  })

  it('leaves choices for someone who avoids all meat, egg and seafood', () => {
    const avoid = ['pork', 'beef', 'chicken', 'seafood', 'egg']
    const left = LIBRARY.filter((d) => !d.tags.some((t) => avoid.includes(t)))
    for (const meal of MAINS) {
      expect(left.filter((d) => d.meals.includes(meal)).length, meal).toBeGreaterThanOrEqual(3)
    }
  })
})
