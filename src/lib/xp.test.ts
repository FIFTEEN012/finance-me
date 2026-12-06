import { describe, expect, it } from 'vitest'
import { calculateXp, isGoalFinished, levelFor, levelTitle, type XpRecords } from './xp'

const none: XpRecords = { transactions: [], goals: [], food: [], water: [], exercise: [], supplies: [] }
const on = (date: string, n = 1) => Array.from({ length: n }, () => ({ date }))
const goal = (savedAmount: number, targetAmount = 100) => ({ savedAmount, targetAmount })

describe('XP', () => {
  it('is zero with nothing recorded', () => {
    expect(calculateXp(none)).toBe(0)
  })

  it('gives 15 per Transaction and 100 per finished goal', () => {
    expect(calculateXp({ ...none, transactions: [{}, {}, {}], goals: [goal(100), goal(150), goal(99)] })).toBe(245)
  })

  it('does not count a goal with no target', () => {
    expect(isGoalFinished(goal(0, 0))).toBe(false)
  })

  it('gives 5 per Food Entry, water entry, Workout Session and Supply', () => {
    const records = {
      ...none,
      food: on('2026-12-01'),
      water: on('2026-12-02'),
      exercise: on('2026-12-03'),
      supplies: [{ startDate: '2026-12-04' }],
    }
    expect(calculateXp(records)).toBe(20)
  })

  it('counts at most 4 of those records per record date, all kinds together', () => {
    const records = {
      ...none,
      food: on('2026-12-01', 2),
      water: on('2026-12-01', 8),
      exercise: on('2026-12-01'),
      supplies: [{ startDate: '2026-12-01' }],
    }
    expect(calculateXp(records)).toBe(20)
    expect(calculateXp({ ...records, food: [...records.food, ...on('2026-12-02')] })).toBe(25)
  })

  it('does not cap Transactions', () => {
    expect(calculateXp({ ...none, transactions: Array.from({ length: 10 }, () => ({})) })).toBe(150)
  })
})

describe('Level', () => {
  it('is one per 200 XP, never below 1', () => {
    expect([0, 199, 200, 399, 400, 2000].map(levelFor)).toEqual([1, 1, 1, 1, 2, 10])
  })
})

describe('Level title', () => {
  it('changes at Levels 6, 12, 18 and 25', () => {
    const titles = [1, 5, 6, 11, 12, 17, 18, 24, 25, 40].map(levelTitle)
    expect(new Set(titles).size).toBe(5)
    expect(titles[0]).toBe(titles[1])
    expect(titles[1]).not.toBe(titles[2])
    expect(titles[2]).toBe(titles[3])
    expect(titles[3]).not.toBe(titles[4])
    expect(titles[6]).not.toBe(titles[5])
    expect(titles[8]).not.toBe(titles[7])
    expect(titles[8]).toBe(titles[9])
  })
})
