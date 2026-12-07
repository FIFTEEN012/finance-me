import { describe, expect, it } from 'vitest'
import { dishFromForm, type DishFormValues } from './dishForm'

const values: DishFormValues = {
  name: '  ข้าวผัดแม่ ', meals: ['lunch', 'dinner'], source: 'home',
  kcal: '520', proteinG: '18', carbsG: '70', fatG: '16.5', tags: ['egg'],
}

describe("the user's own Dish", () => {
  it('is built from the form, name trimmed', () => {
    expect(dishFromForm(values)).toEqual({
      dish: {
        name: 'ข้าวผัดแม่', meals: ['lunch', 'dinner'], source: 'home',
        kcal: 520, proteinG: 18, carbsG: 70, fatG: 16.5, tags: ['egg'],
      },
    })
  })

  it('counts blank macros as 0', () => {
    expect(dishFromForm({ ...values, proteinG: '', carbsG: ' ', fatG: '' })).toMatchObject({
      dish: { proteinG: 0, carbsG: 0, fatG: 0 },
    })
  })

  it.each([
    [{ name: '  ' }, 'ใส่ชื่อเมนู'],
    [{ name: 'ก'.repeat(121) }, 'ชื่อเมนูยาวเกินไป'],
    [{ meals: [] }, 'เลือกอย่างน้อย 1 มื้อ'],
    [{ kcal: '' }, 'ใส่แคลอรี่มากกว่า 0'],
    [{ kcal: '0' }, 'ใส่แคลอรี่มากกว่า 0'],
    [{ kcal: 'abc' }, 'ใส่แคลอรี่มากกว่า 0'],
    [{ kcal: '99999' }, 'แคลอรี่สูงเกินไป'],
    [{ proteinG: '-1' }, 'สารอาหารต้องเป็นตัวเลขตั้งแต่ 0'],
    [{ fatG: 'x' }, 'สารอาหารต้องเป็นตัวเลขตั้งแต่ 0'],
  ])('is refused for %j', (patch, error) => {
    expect(dishFromForm({ ...values, ...(patch as Partial<DishFormValues>) })).toEqual({ error })
  })
})
