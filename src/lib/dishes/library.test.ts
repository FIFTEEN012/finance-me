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

  it('lists every recipe ingredient on its dish, bought or home-made', () => {
    for (const recipe of RECIPES) {
      const listed = LIBRARY.find((d) => d.id === recipe.id)?.ingredients
      expect(listed?.map((i) => [i.name, i.grams]), recipe.name)
        .toEqual(recipe.items.map(([id, grams]) => [byId.get(id)?.name, grams]))
    }
  })

  it('gives every ingredient an icon that Windows 10 can draw', () => {
    for (const d of LIBRARY) {
      for (const i of d.ingredients ?? []) {
        expect(i.icon, i.name).toMatch(/\p{Extended_Pictographic}/u)
        // Newer than Emoji 12: shows as an empty box on Windows 10.
        expect(i.icon, i.name).not.toMatch(/[\u{1FA83}-\u{1FA86}\u{1FA96}-\u{1FAFF}\u{1F9CB}]/u)
      }
    }
  })

  it('leaves choices for someone who avoids all meat, egg and seafood', () => {
    const avoid = ['pork', 'beef', 'chicken', 'seafood', 'egg']
    const left = LIBRARY.filter((d) => !d.tags.some((t) => avoid.includes(t)))
    for (const meal of MAINS) {
      expect(left.filter((d) => d.meals.includes(meal)).length, meal).toBeGreaterThanOrEqual(3)
    }
  })
})
