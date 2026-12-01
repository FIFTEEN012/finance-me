import { describe, expect, it } from 'vitest'
import type { ExerciseEntry, WeeklyPlan, WeeklyPlanChoices } from '@/types'
import { getMove, movesForFocus } from './moves'
import { planMinutes } from './workoutPlan'
import { checkCoachPlan, COACH_LIMITS } from './coachPlan'

// 2026-12-07 is a Monday.
const MONDAY = '2026-12-07'

const choices = (over: Partial<WeeklyPlanChoices> = {}): WeeklyPlanChoices => ({
  weekdays: [1, 3, 5], // Mon 7, Wed 9, Fri 11
  minutes: 30,
  equipment: 'bodyweight',
  level: 'beginner',
  goal: 'maintain',
  ...over,
})

const move = (moveId: string, sets = 3, count = 12, restSeconds = 60) => ({ moveId, sets, count, restSeconds })

/** A sensible answer: lower body Monday, upper body Wednesday, core Friday. */
const goodAnswer = {
  days: [
    { date: '2026-12-07', moves: [move('bodyweight-squat'), move('glute-bridge'), move('calf-raise'), move('sit-to-stand')] },
    { date: '2026-12-09', moves: [move('knee-push-up'), move('wall-push-up'), move('superman'), move('prone-y-raise')] },
    { date: '2026-12-11', moves: [move('dead-bug'), move('bird-dog'), move('forearm-plank', 3, 30, 45)] },
  ],
}

/** The main Moves of a checked day: everything that is not warm-up or cool-down. */
const mainIds = (plan: WeeklyPlan, i: number) =>
  plan.days[i].plan.moves.map((m) => m.moveId).filter((id) => getMove(id)?.group !== 'stretch')

/** What every checked Weekly Plan must satisfy, whatever the AI said. */
function expectValid(weekly: WeeklyPlan, c: WeeklyPlanChoices) {
  expect(weekly.source).toBe('coach')
  expect(weekly.startDate).toBe(MONDAY)
  expect(weekly.choices).toEqual(c)
  expect(weekly.days.length).toBe(c.weekdays.length)
  const allowed = new Set(movesForFocus('full', c.level, c.equipment === 'dumbbell' ? ['bodyweight', 'dumbbell'] : ['bodyweight']).map((m) => m.id))
  for (const day of weekly.days) {
    expect(day.plan.moves.length).toBeGreaterThan(0)
    expect(planMinutes(day.plan)).toBeLessThanOrEqual(c.minutes)
    for (const m of day.plan.moves) {
      const lib = getMove(m.moveId)
      expect(lib, m.moveId).toBeDefined()
      if (lib!.group !== 'stretch') expect(allowed.has(m.moveId), m.moveId).toBe(true)
      expect(m.sets).toBeGreaterThanOrEqual(COACH_LIMITS.sets.min)
      expect(m.sets).toBeLessThanOrEqual(COACH_LIMITS.sets.max)
      const range = lib!.countMode === 'seconds' ? COACH_LIMITS.seconds : COACH_LIMITS.reps
      expect(m.count).toBeGreaterThanOrEqual(range.min)
      expect(m.count).toBeLessThanOrEqual(range.max)
      expect(m.restSeconds).toBeGreaterThanOrEqual(COACH_LIMITS.restSeconds.min)
      expect(m.restSeconds).toBeLessThanOrEqual(COACH_LIMITS.restSeconds.max)
      expect(Number.isInteger(m.sets) && Number.isInteger(m.count) && Number.isInteger(m.restSeconds)).toBe(true)
    }
  }
}

describe('checkCoachPlan', () => {
  it('keeps a valid answer: the Moves the Coach chose, framed by a warm-up and cool-down from the library', () => {
    const weekly = checkCoachPlan(JSON.stringify(goodAnswer), choices(), [], MONDAY)
    expectValid(weekly, choices())
    expect(weekly.days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-09', '2026-12-11'])
    expect(mainIds(weekly, 0)).toEqual(['bodyweight-squat', 'glute-bridge', 'calf-raise', 'sit-to-stand'])
    expect(mainIds(weekly, 1)).toEqual(['knee-push-up', 'wall-push-up', 'superman', 'prone-y-raise'])
    const first = weekly.days[0].plan.moves
    expect(getMove(first[0].moveId)?.warmUp).toBe(true)
    expect(getMove(first.at(-1)!.moveId)?.coolDown).toBe(true)
    // The Coach's numbers stand when they are in range.
    expect(weekly.days[0].plan.moves.find((m) => m.moveId === 'glute-bridge')).toEqual(move('glute-bridge'))
    // Coach days follow no single focus; the builder's activity and format for the goal apply.
    expect(weekly.days[0].focus).toBeUndefined()
    expect(weekly.days[0].plan.activity).toBe('weights')
  })

  it('accepts an answer that is already parsed', () => {
    const weekly = checkCoachPlan(goodAnswer, choices(), [], MONDAY)
    expect(mainIds(weekly, 2)).toEqual(['dead-bug', 'bird-dog', 'forearm-plank'])
  })

  it('drops Moves outside the library, or above the chosen level or equipment, and fills a day left too thin with the builder', () => {
    const answer = {
      days: [
        // Made up, dumbbell and intermediate Moves are dropped; three good ones remain.
        { date: '2026-12-07', moves: [move('burpee-deluxe'), move('goblet-squat'), move('reverse-lunge'), move('bodyweight-squat'), move('glute-bridge'), move('calf-raise')] },
        // Only one usable Move: the builder makes this day.
        { date: '2026-12-09', moves: [move('dumbbell-biceps-curl'), move('push-up'), move('knee-push-up'), { moveId: 42 }, 'nonsense', null] },
        goodAnswer.days[2],
      ],
    }
    const weekly = checkCoachPlan(answer, choices(), [], MONDAY)
    expectValid(weekly, choices())
    expect(mainIds(weekly, 0)).toEqual(['bodyweight-squat', 'glute-bridge', 'calf-raise'])
    expect(weekly.days[1].focus).toBeDefined()
    expect(mainIds(weekly, 1).length).toBeGreaterThanOrEqual(1)
    expect(mainIds(weekly, 1)).not.toContain('push-up')
  })

  it('lets dumbbell and intermediate Moves through when the user chose them', () => {
    const c = choices({ equipment: 'dumbbell', level: 'intermediate' })
    const answer = { days: [{ date: '2026-12-07', moves: [move('goblet-squat'), move('reverse-lunge'), move('dumbbell-romanian-deadlift')] }] }
    const weekly = checkCoachPlan(answer, c, [], MONDAY)
    expectValid(weekly, c)
    expect(mainIds(weekly, 0)).toEqual(['goblet-squat', 'reverse-lunge', 'dumbbell-romanian-deadlift'])
  })

  it('clamps sets, reps, seconds and rest into the safe ranges, and fills missing numbers from the library', () => {
    const answer = {
      days: [{
        date: '2026-12-07',
        moves: [
          move('bodyweight-squat', 50, 500, 900),
          move('glute-bridge', 0, -3, -10),
          move('calf-raise', 2.6, 11.4, 33.3),
          { moveId: 'sit-to-stand', sets: '3', count: null },
        ],
      }],
    }
    const weekly = checkCoachPlan(answer, choices({ minutes: 45 }), [], MONDAY)
    expectValid(weekly, choices({ minutes: 45 }))
    const byId = Object.fromEntries(weekly.days[0].plan.moves.map((m) => [m.moveId, m]))
    expect(byId['bodyweight-squat']).toEqual({ moveId: 'bodyweight-squat', sets: 5, count: 20, restSeconds: 120 })
    expect(byId['glute-bridge']).toEqual({ moveId: 'glute-bridge', sets: 1, count: 5, restSeconds: 0 })
    expect(byId['calf-raise']).toEqual({ moveId: 'calf-raise', sets: 3, count: 11, restSeconds: 33 })
    // sit-to-stand recommends 2 × 10, rest 60.
    expect(byId['sit-to-stand']).toEqual({ moveId: 'sit-to-stand', sets: 2, count: 10, restSeconds: 60 })
  })

  it('clamps seconds Moves on their own range', () => {
    const answer = { days: [{ date: '2026-12-11', moves: [move('forearm-plank', 3, 600, 30), move('side-plank', 3, 1, 30), move('dead-bug')] }] }
    const weekly = checkCoachPlan(answer, choices(), [], MONDAY)
    const byId = Object.fromEntries(weekly.days[2].plan.moves.map((m) => [m.moveId, m]))
    expect(byId['forearm-plank'].count).toBe(60)
    expect(byId['side-plank'].count).toBe(10)
  })

  it('keeps every day within the chosen minutes, dropping Moves from the end first', () => {
    const long = { days: [{ date: '2026-12-07', moves: [
      move('bodyweight-squat', 5, 20, 120), move('glute-bridge', 5, 20, 120), move('calf-raise', 5, 20, 120),
      move('sit-to-stand', 5, 20, 120), move('dead-bug', 5, 20, 120), move('bird-dog', 5, 20, 120),
    ] }] }
    for (const minutes of [15, 30, 45]) {
      const c = choices({ minutes })
      const weekly = checkCoachPlan(long, c, [], MONDAY)
      expectValid(weekly, c)
    }
    const at45 = checkCoachPlan(long, choices({ minutes: 45 }), [], MONDAY)
    expect(mainIds(at45, 0)[0]).toBe('bodyweight-squat')
    expect(mainIds(at45, 0).length).toBeLessThan(6)
  })

  it.each([
    ['broken JSON', '{"days": [ {"date": '],
    ['empty text', ''],
    ['an empty object', {}],
    ['no days', { days: [] }],
    ['days that are not a list', { days: 'monday' }],
    ['null', null],
    ['days on dates outside the week', { days: [{ date: '2027-01-01', moves: goodAnswer.days[0].moves }] }],
  ])('makes the whole week with the builder when the answer is %s', (_, answer) => {
    const weekly = checkCoachPlan(answer, choices(), [], MONDAY)
    expectValid(weekly, choices())
    expect(weekly.days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-09', '2026-12-11'])
    for (const day of weekly.days) {
      expect(day.focus).toBeDefined()
      expect(mainIds(weekly, weekly.days.indexOf(day)).length).toBeGreaterThan(0)
    }
  })

  it('never trains the same body part on two days in a row', () => {
    const c = choices({ weekdays: [1, 2, 3] }) // Mon, Tue, Wed
    const legs = [move('bodyweight-squat'), move('glute-bridge'), move('calf-raise'), move('sit-to-stand')]
    const answer = { days: [
      { date: '2026-12-07', moves: [...legs, move('dead-bug')] },
      { date: '2026-12-08', moves: [...legs, move('knee-push-up'), move('wall-push-up'), move('superman')] },
      { date: '2026-12-09', moves: legs },
    ] }
    const weekly = checkCoachPlan(answer, c, [], MONDAY)
    expectValid(weekly, c)
    const parts = weekly.days.map((_, i) => new Set(mainIds(weekly, i).map((id) => getMove(id)!.group).filter((g) => g !== 'cardio')))
    for (let i = 1; i < parts.length; i++) {
      for (const g of parts[i]) expect(parts[i - 1].has(g), `${weekly.days[i].date} ${g}`).toBe(false)
    }
    expect(mainIds(weekly, 1)).toEqual(['knee-push-up', 'wall-push-up', 'superman'])
    expect(mainIds(weekly, 2)).toEqual(['bodyweight-squat', 'glute-bridge', 'calf-raise', 'sit-to-stand'])
  })

  it('does not start the week on the body part trained the day before it', () => {
    const yesterday: ExerciseEntry = {
      id: 's1', date: '2026-12-06', activity: 'weights', name: 'เวท', minutes: 30, kcal: 100, createdAt: '2026-12-06T10:00:00Z',
      moves: [{ moveId: 'bodyweight-squat', sets: 3, count: 12 }],
      effort: 'hard',
    }
    const weekly = checkCoachPlan(goodAnswer, choices(), [yesterday], MONDAY)
    expectValid(weekly, choices())
    // Monday's legs day is not allowed after Sunday's squats; the builder picks another part.
    expect(mainIds(weekly, 0).some((id) => getMove(id)!.group === 'legs')).toBe(false)
  })

  it('makes a stretching week from stretches only', () => {
    const c = choices({ goal: 'stretch' })
    const answer = { days: [{ date: '2026-12-07', moves: [move('leg-swings', 2, 30, 15), move('cat-cow', 2, 8, 15), move('standing-quad-stretch', 2, 30, 15), move('bodyweight-squat')] }] }
    const weekly = checkCoachPlan(answer, c, [], MONDAY)
    expectValid(weekly, c)
    for (const day of weekly.days) {
      for (const m of day.plan.moves) expect(getMove(m.moveId)!.group).toBe('stretch')
    }
    expect(weekly.days[0].plan.moves.map((m) => m.moveId)).toEqual(['arm-circles', 'leg-swings', 'cat-cow', 'standing-quad-stretch', 'chest-stretch'])
  })

  it('holds for every choice the form offers, with a hostile answer', () => {
    const hostile = { days: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${String(7 + i).padStart(2, '0')}`,
      moves: [move('push-up', 99, 999, 999), move('goblet-squat', -1, 0, -1), move('mountain-climber', 9, 9, 9), move('dead-bug', 9, 99, 999), move('bird-dog'), move('side-plank')],
    })) }
    for (const goal of ['lose', 'maintain', 'gain', 'stretch'] as const)
      for (const minutes of [15, 30, 45])
        for (const equipment of ['bodyweight', 'dumbbell'] as const)
          for (const level of ['beginner', 'intermediate'] as const)
            for (const weekdays of [[1, 2], [1, 3, 5], [0, 1, 2, 3, 4, 5]]) {
              const c = choices({ goal, minutes, equipment, level, weekdays })
              expectValid(checkCoachPlan(hostile, c, [], MONDAY), c)
            }
  })
})
