import { describe, expect, it } from 'vitest'
import type { ExerciseEntry, WeeklyPlanChoices } from '@/types'
import { getMove, type MoveLevel } from './moves'
import { planMinutes } from './workoutPlan'
import type { BuilderEquipment, PlanGoal } from './workoutBuilder'
import { makeWeeklyPlan, weekView } from './weeklyPlan'

// 2026-12-07 is a Monday.
const MONDAY = '2026-12-07'

const choices = (over: Partial<WeeklyPlanChoices> = {}): WeeklyPlanChoices => ({
  weekdays: [1, 3, 5],
  minutes: 30,
  equipment: 'bodyweight',
  level: 'beginner',
  goal: 'maintain',
  ...over,
})

describe('makeWeeklyPlan', () => {
  it('makes one Workout Plan per chosen weekday, on the dates of the 7 days from the start', () => {
    const weekly = makeWeeklyPlan(choices({ weekdays: [0, 2, 4] }), [], MONDAY)
    expect(weekly.startDate).toBe(MONDAY)
    expect(weekly.source).toBe('builder')
    // Tue 8, Thu 10, Sun 13
    expect(weekly.days.map((d) => d.date)).toEqual(['2026-12-08', '2026-12-10', '2026-12-13'])
    for (const day of weekly.days) {
      expect(day.plan.moves.length).toBeGreaterThan(0)
      expect(day.sessionId).toBeUndefined()
    }
  })

  it('gives each new Weekly Plan its own id', () => {
    expect(makeWeeklyPlan(choices(), [], MONDAY).id).not.toBe(makeWeeklyPlan(choices(), [], MONDAY).id)
  })

  it('varies the body parts from one training day to the next', () => {
    const weekly = makeWeeklyPlan(choices({ weekdays: [1, 2, 3, 4] }), [], MONDAY)
    const focuses = weekly.days.map((d) => d.focus)
    for (let i = 1; i < focuses.length; i++) expect(focuses[i]).not.toBe(focuses[i - 1])
    const plans = weekly.days.map((d) => JSON.stringify(d.plan.moves))
    expect(new Set(plans).size).toBe(plans.length)
  })

  it('does not start the week on the body part the last Workout Session trained', () => {
    const first = makeWeeklyPlan(choices({ weekdays: [1, 3] }), [], MONDAY).days[0]
    const lastSession: ExerciseEntry = {
      id: 's1',
      date: '2026-12-06',
      activity: 'weights',
      name: 'เวท',
      minutes: 30,
      kcal: 100,
      createdAt: '2026-12-06T10:00:00Z',
      moves: first.plan.moves.map((m) => ({ moveId: m.moveId, sets: m.sets, count: m.count })),
    }
    const next = makeWeeklyPlan(choices({ weekdays: [1, 3] }), [lastSession], MONDAY).days[0]
    expect(next.focus).not.toBe(first.focus)
  })

  it('keeps the choices it was made from', () => {
    const c = choices({ goal: 'gain', minutes: 45, equipment: 'dumbbell', level: 'intermediate' })
    expect(makeWeeklyPlan(c, [], MONDAY).choices).toEqual(c)
  })

  const GOALS: PlanGoal[] = ['lose', 'maintain', 'gain', 'stretch']
  const LEVELS: MoveLevel[] = ['beginner', 'intermediate']
  const EQUIPMENT: BuilderEquipment[] = ['bodyweight', 'dumbbell']
  for (const goal of GOALS)
    for (const minutes of [15, 30, 45])
      for (const level of LEVELS)
        for (const equipment of EQUIPMENT)
          it(`keeps every day within ${minutes} min (${goal} / ${level} / ${equipment})`, () => {
            const weekly = makeWeeklyPlan(
              choices({ weekdays: [0, 1, 2, 3, 4, 5], goal, minutes, level, equipment }),
              [],
              MONDAY,
            )
            expect(weekly.days).toHaveLength(6)
            for (const day of weekly.days) {
              expect(planMinutes(day.plan)).toBeLessThanOrEqual(minutes)
              for (const m of day.plan.moves) {
                const move = getMove(m.moveId)!
                if (level === 'beginner') expect(move.level).toBe('beginner')
                if (equipment === 'bodyweight') expect(move.equipment).toBe('bodyweight')
              }
            }
          })
})

describe('weekView', () => {
  const weekly = makeWeeklyPlan(choices({ weekdays: [1, 3, 5] }), [], MONDAY) // Mon 7, Wed 9, Fri 11

  it('lists the 7 days from the start, marking today, training days and done days', () => {
    const done = { ...weekly, days: weekly.days.map((d, i) => (i === 0 ? { ...d, sessionId: 'sess-1' } : d)) }
    const view = weekView(done, '2026-12-09')
    expect(view.days.map((d) => d.date)).toEqual([
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13',
    ])
    expect(view.days.map((d) => d.isToday)).toEqual([false, false, true, false, false, false, false])
    expect(view.days.map((d) => d.status)).toEqual(['done', 'rest', 'todo', 'rest', 'todo', 'rest', 'rest'])
    expect(view.today?.date).toBe('2026-12-09')
    expect(view.over).toBe(false)
  })

  it('keeps a missed day in place, still to do', () => {
    const view = weekView(weekly, '2026-12-10')
    expect(view.days[0]).toMatchObject({ date: '2026-12-07', status: 'todo' })
    expect(view.today).toBeNull() // Thursday is a rest day
  })

  it('is over once the 7 days have passed', () => {
    expect(weekView(weekly, '2026-12-13').over).toBe(false)
    expect(weekView(weekly, '2026-12-14').over).toBe(true)
  })
})
