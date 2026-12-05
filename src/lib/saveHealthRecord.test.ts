import { beforeEach, describe, expect, it } from 'vitest'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useSupplyStore } from '@/store/useSupplyStore'
import { saveHealthFood, saveHealthSupply, saveHealthWater, saveHealthWorkout } from './saveHealthRecord'

const date = '2026-12-05'

beforeEach(() => {
  useNutritionStore.setState({ food: [], water: [], exercise: [], profile: null })
  useSupplyStore.setState({ items: [] })
})

describe('saving from the Health Tab', () => {
  it('adds a Food Entry, and undo removes only that one', () => {
    useNutritionStore.getState().addFood({ date, meal: 'lunch', name: 'ข้าว', kcal: 200 })
    const saved = saveHealthFood({ date, meal: 'dinner', name: 'ส้มตำ', kcal: 120 })

    expect(saved.message).toBe('บันทึกอาหาร ส้มตำ 120 kcal แล้ว')
    expect(useNutritionStore.getState().food.map((e) => e.name)).toEqual(['ข้าว', 'ส้มตำ'])

    expect(saved.undo()).toEqual({ undone: true, message: 'ยกเลิกรายการแล้ว' })
    expect(useNutritionStore.getState().food.map((e) => e.name)).toEqual(['ข้าว'])
  })

  it('adds water on the day, and undo removes it', () => {
    const saved = saveHealthWater(date, 1250)

    expect(saved.message).toBe('ดื่มน้ำ 1,250 มล. แล้ว')
    expect(useNutritionStore.getState().water).toMatchObject([{ date, ml: 1250 }])

    saved.undo()
    expect(useNutritionStore.getState().water).toEqual([])
  })

  it('adds a Workout Session, and undo removes it', () => {
    const saved = saveHealthWorkout({ date, activity: 'brisk_walk', name: 'เดินเร็ว', minutes: 30, kcal: 150 })

    expect(saved.message).toBe('บันทึก เดินเร็ว 30 นาที แล้ว')
    expect(useNutritionStore.getState().exercise).toMatchObject([{ name: 'เดินเร็ว', minutes: 30 }])

    saved.undo()
    expect(useNutritionStore.getState().exercise).toEqual([])
  })

  it('adds a Supply, and undo removes it', () => {
    const saved = saveHealthSupply({ name: 'ยาสระผม', startDate: date, shape: 'bottle' })

    expect(saved.message).toBe('เพิ่มของใช้ ยาสระผม แล้ว')
    expect(useSupplyStore.getState().items).toMatchObject([{ name: 'ยาสระผม', startDate: date }])

    saved.undo()
    expect(useSupplyStore.getState().items).toEqual([])
  })

  it('says so when undo finds the record already deleted', () => {
    const saved = saveHealthWater(date, 250)
    useNutritionStore.getState().deleteWater(useNutritionStore.getState().water[0].id)

    expect(saved.undo()).toEqual({ undone: false, message: 'รายการนี้ถูกลบไปแล้ว' })
  })
})
