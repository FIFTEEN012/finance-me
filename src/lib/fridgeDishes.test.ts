import { describe, expect, it } from 'vitest'

import { checkFridgeAnswer, fridgePrompt, fridgeRequestSchema, mealKcal, type FridgeRequest } from './fridgeDishes'

const request: FridgeRequest = { ingredients: 'อกไก่ บรอกโคลี', aim: 'lose', meal: 'dinner', kcal: 500, avoid: [] }
const answer = (...dishes: object[]) => JSON.stringify({ dishes })
const chicken = { name: 'อกไก่', grams: 150, tableId: 'chicken-breast', kcal: 999, proteinG: 1, carbsG: 1, fatG: 1 }
const sauce = { name: 'ซอสพริก', grams: 20, tableId: '', kcal: 30, proteinG: 0.5, carbsG: 6, fatG: 0 }
const dish = (over: object = {}) => ({ name: 'อกไก่ผัด', ingredients: [chicken], steps: ['ผัด'], ...over })

describe('mealKcal', () => {
  it('gives each meal its share of the day, within what the server accepts', () => {
    expect(mealKcal(2000, 'breakfast')).toBe(600)
    expect(mealKcal(2000, 'lunch')).toBe(800)
    expect(mealKcal(2000, 'snack')).toBe(200)
    expect(mealKcal(200, 'snack')).toBe(100)
  })
})

describe('fridgeRequestSchema', () => {
  it('refuses empty or very long ingredient text', () => {
    expect(fridgeRequestSchema.safeParse(request).success).toBe(true)
    expect(fridgeRequestSchema.safeParse({ ...request, ingredients: '   ' }).success).toBe(false)
    expect(fridgeRequestSchema.safeParse({ ...request, ingredients: 'ก'.repeat(501) }).success).toBe(false)
  })
})

describe('fridgePrompt', () => {
  it('carries the ingredients, aim, calories and avoided foods', () => {
    const prompt = fridgePrompt({ ...request, avoid: ['pork'] })
    expect(prompt).toContain('อกไก่ บรอกโคลี')
    expect(prompt).toContain('ลดน้ำหนัก')
    expect(prompt).toContain('500')
    expect(prompt).toContain('หมู')
    expect(fridgePrompt({ ...request, aim: 'exercise' })).toContain('โปรตีน')
  })
})

describe('checkFridgeAnswer', () => {
  it("takes a table ingredient's numbers from the table, not from AI", () => {
    const [result] = checkFridgeAnswer(answer(dish()), request)
    expect(result).toMatchObject({ kcal: 248, proteinG: 47, carbsG: 0, fatG: 5, estimated: false })
    expect(result.ingredients).toEqual([{ name: 'อกไก่', grams: 150, icon: '🍗' }])
  })

  it('keeps AI numbers for other ingredients and marks the dish estimated', () => {
    const [result] = checkFridgeAnswer(answer(dish({ ingredients: [chicken, sauce] })), request)
    expect(result).toMatchObject({ kcal: 278, estimated: true })
  })

  it('clamps numbers the grams cannot hold', () => {
    const wild = { ...sauce, grams: 10, kcal: 5000, proteinG: -4, carbsG: 500 }
    const [result] = checkFridgeAnswer(answer(dish({ ingredients: [wild] })), request)
    expect(result).toMatchObject({ kcal: 90, proteinG: 0, carbsG: 10 })
  })

  it('drops dishes with an avoided food, no name, or no usable ingredient', () => {
    const results = checkFridgeAnswer(
      answer(dish(), dish({ name: '' }), dish({ ingredients: [{ ...sauce, grams: 0 }] }), dish({ name: 'ซอส', ingredients: [sauce] })),
      { ...request, avoid: ['chicken'] },
    )
    expect(results.map((d) => d.name)).toEqual(['ซอส'])
  })

  it('keeps at most three dishes and answers nothing for nonsense', () => {
    expect(checkFridgeAnswer(answer(dish(), dish(), dish(), dish()), request)).toHaveLength(3)
    expect(checkFridgeAnswer('not json', request)).toEqual([])
    expect(checkFridgeAnswer('{"dishes":[null,3]}', request)).toEqual([])
  })
})
