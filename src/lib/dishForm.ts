import { MAX_NAME_LENGTH } from './mealPlanAi'
import type { Dish, DishSource, DishTag, MealType } from '@/types'

const MAX_DISH_KCAL = 5000

export interface DishFormValues {
  name: string
  meals: MealType[]
  source: DishSource
  kcal: string
  proteinG: string
  carbsG: string
  fatG: string
  tags: DishTag[]
}

export function dishFromForm(values: DishFormValues): { dish: Omit<Dish, 'id'> } | { error: string } {
  const name = values.name.trim()
  if (!name) return { error: 'ใส่ชื่อเมนู' }
  if (name.length > MAX_NAME_LENGTH) return { error: 'ชื่อเมนูยาวเกินไป' }
  if (values.meals.length === 0) return { error: 'เลือกอย่างน้อย 1 มื้อ' }
  const kcal = Number(values.kcal)
  if (!(kcal > 0)) return { error: 'ใส่แคลอรี่มากกว่า 0' }
  if (kcal > MAX_DISH_KCAL) return { error: 'แคลอรี่สูงเกินไป' }
  const [proteinG, carbsG, fatG] = [values.proteinG, values.carbsG, values.fatG].map((v) => Number(v.trim() || 0))
  if (![proteinG, carbsG, fatG].every((v) => v >= 0 && Number.isFinite(v))) {
    return { error: 'สารอาหารต้องเป็นตัวเลขตั้งแต่ 0' }
  }
  const { meals, source, tags } = values
  return { dish: { name, meals, source, kcal, proteinG, carbsG, fatG, tags } }
}
