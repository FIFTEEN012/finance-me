import { describe, expect, it } from 'vitest'
import {
  bmiLabel,
  bmr,
  burnedOn,
  estimateBurn,
  exerciseWater,
  minutesOn,
  formatPace,
  paceMinPerKm,
  recommend,
  weekMinutes,
  weeklyExercise,
} from './fitness'
import type { ExerciseEntry, HealthProfile } from '@/types'

let seq = 0
function ex(date: string, minutes: number, kcal: number): ExerciseEntry {
  seq++
  return { id: `e-${seq}`, date, activity: 'run', name: 'วิ่ง', minutes, kcal, createdAt: `${date}T01:00:00Z` }
}

const man: HealthProfile = {
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 70,
  activity: 'sedentary',
  goal: 'maintain',
  updatedAt: '2026-11-19T00:00:00Z',
}

describe('estimateBurn', () => {
  it('uses MET × kg × hours', () => {
    // running 8.3 MET, 70 kg, 30 min
    expect(estimateBurn('run', 30, 70)).toBe(291)
    expect(estimateBurn('brisk_walk', 60, 60)).toBe(258)
  })

  it('leaves "other" and invalid input at zero', () => {
    expect(estimateBurn('other', 30, 70)).toBe(0)
    expect(estimateBurn('run', 0, 70)).toBe(0)
    expect(estimateBurn('unknown', 30, 70)).toBe(0)
  })
})

describe('daily and weekly exercise totals', () => {
  const entries = [
    ex('2026-11-16', 30, 250), // Monday
    ex('2026-11-19', 20, 150), // Thursday
    ex('2026-11-19', 40, 300),
    ex('2026-11-22', 15, 100), // Sunday
    ex('2026-11-23', 60, 500), // next Monday
  ]

  it('sums one day', () => {
    expect(minutesOn(entries, '2026-11-19')).toBe(60)
    expect(burnedOn(entries, '2026-11-19')).toBe(450)
  })

  it('sums Monday to Sunday of the week', () => {
    expect(weekMinutes(entries, '2026-11-19')).toBe(105)
    expect(weekMinutes(entries, '2026-11-22')).toBe(105)
    expect(weekMinutes(entries, '2026-11-23')).toBe(60)
  })
})

describe('weeklyExercise', () => {
  const entries = [
    ex('2026-11-16', 30, 200), // Monday
    ex('2026-11-18', 45, 300),
    ex('2026-11-22', 50, 350), // Sunday
    ex('2026-11-15', 90, 700), // Sunday of the week before
    ex('2026-11-23', 60, 500), // next Monday
  ]

  it('counts the minutes of the Monday-to-Sunday week against 150 minutes without a profile', () => {
    expect(weeklyExercise(entries, null, '2026-11-18')).toEqual({ minutes: 125, target: 150, reached: false })
  })

  it('is reached at the target', () => {
    expect(weeklyExercise([...entries, ex('2026-11-20', 25, 150)], null, '2026-11-22')).toEqual({
      minutes: 150,
      target: 150,
      reached: true,
    })
  })

  it('uses the weekly target of the health profile', () => {
    expect(weeklyExercise(entries, { ...man, goal: 'lose' }, '2026-11-22').target).toBe(250)
    expect(weeklyExercise(entries, { ...man, goal: 'maintain' }, '2026-11-22').target).toBe(150)
    expect(weeklyExercise(entries, { ...man, goal: 'gain' }, '2026-11-22').target).toBe(150)
  })

  it('starts again at zero on a new week', () => {
    expect(weeklyExercise(entries.slice(0, 4), null, '2026-11-23')).toEqual({ minutes: 0, target: 150, reached: false })
  })
})

describe('exerciseWater', () => {
  it('adds about 500 ml per hour in 50 ml steps', () => {
    expect(exerciseWater(0)).toBe(0)
    expect(exerciseWater(60)).toBe(500)
    expect(exerciseWater(30)).toBe(250)
    expect(exerciseWater(45)).toBe(400)
  })
})

describe('bmr', () => {
  it('follows Mifflin–St Jeor', () => {
    expect(bmr(man)).toBe(1649) // 700 + 1093.75 - 150 + 5
    expect(bmr({ ...man, sex: 'female' })).toBe(1483)
  })
})

describe('recommend', () => {
  it('maintains at TDEE rounded to 50, with water at 33 ml/kg', () => {
    const r = recommend(man)
    expect(r.tdee).toBe(1979)
    expect(r.calories).toBe(2000)
    expect(r.water).toBe(2300)
    expect(r.weeklyExerciseMinutes).toBe(150)
    expect(r.minutesPerSession).toBe(30)
    expect(r.calorieFloorApplied).toBe(false)
  })

  it('takes 500 kcal off to lose weight and suggests more exercise', () => {
    const r = recommend({ ...man, goal: 'lose' })
    expect(r.calories).toBe(1500)
    expect(r.weeklyExerciseMinutes).toBe(250)
    expect(r.minutesPerSession).toBe(50)
  })

  it('never goes below the minimum safe intake', () => {
    const small: HealthProfile = { ...man, sex: 'female', age: 60, heightCm: 150, weightKg: 45, goal: 'lose' }
    const r = recommend(small)
    expect(r.calories).toBe(1200)
    expect(r.calorieFloorApplied).toBe(true)
  })

  it('adds a surplus to gain weight', () => {
    expect(recommend({ ...man, goal: 'gain' }).calories).toBe(2300)
  })

  it('scales with daily activity', () => {
    expect(recommend({ ...man, activity: 'very_active' }).tdee).toBe(2845)
  })

  it('reports BMI with Asian cut-offs', () => {
    expect(recommend(man).bmi).toBe(22.9)
    expect(bmiLabel(22.9)).toBe('ปกติ')
    expect(bmiLabel(24)).toBe('น้ำหนักเกิน')
    expect(bmiLabel(17)).toBe('น้ำหนักน้อย')
    expect(bmiLabel(31)).toBe('อ้วนระดับ 2')
  })
})

describe('paceMinPerKm', () => {
  it('is minutes per kilometre', () => {
    expect(paceMinPerKm(55, 10)).toBe(5.5)
    expect(paceMinPerKm(30, 5)).toBe(6)
  })

  it('has no pace for a missing, zero or negative distance or time', () => {
    expect(paceMinPerKm(30, undefined)).toBeNull()
    expect(paceMinPerKm(30, 0)).toBeNull()
    expect(paceMinPerKm(30, -2)).toBeNull()
    expect(paceMinPerKm(0, 5)).toBeNull()
    expect(paceMinPerKm(30, Number.NaN)).toBeNull()
  })
})

describe('formatPace', () => {
  it('shows minutes and seconds per km', () => {
    expect(formatPace(55, 10)).toBe('5:30 /กม.')
    expect(formatPace(31, 5)).toBe('6:12 /กม.')
  })

  it('carries a rounded-up 60 seconds into the minute', () => {
    expect(formatPace(29.999, 5)).toBe('6:00 /กม.')
  })

  it('is null without a usable distance', () => {
    expect(formatPace(30, undefined)).toBeNull()
    expect(formatPace(30, 0)).toBeNull()
  })
})

describe('distance does not change calories', () => {
  it('estimateBurn depends on minutes, weight and MET only', () => {
    expect(estimateBurn('run', 30, 60)).toBe(Math.round(8.3 * 60 * 0.5))
  })
})
