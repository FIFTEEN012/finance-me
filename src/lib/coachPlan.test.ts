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
/** `source` null: either, as when a hostile answer leaves the Coach no usable day. */
function expectValid(weekly: WeeklyPlan, c: WeeklyPlanChoices, source: WeeklyPlan['source'] | null = 'coach') {
  if (source) expect(weekly.source).toBe(source)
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
  ])('makes the whole week with the builder, labelled as the builder\'s, when the answer is %s', (_, answer) => {
    const weekly = checkCoachPlan(answer, choices(), [], MONDAY)
    expectValid(weekly, choices(), 'builder')
    expect(weekly.days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-09', '2026-12-11'])
    for (const day of weekly.days) {
      expect(day.focus).toBeDefined()
      expect(mainIds(weekly, weekly.days.indexOf(day)).length).toBeGreaterThan(0)
    }
  })

  it('makes a builder week like the builder does when the answer is unusable: no Coach Effort Rating changes', () => {
    const easy: ExerciseEntry = {
      id: 's0', date: '2026-12-01', activity: 'weights', name: '', minutes: 30, kcal: 0, createdAt: '2026-12-01T10:00:00Z',
      moves: [{ moveId: 'bodyweight-squat', sets: 1, count: 5 }, { moveId: 'knee-push-up', sets: 1, count: 5 }, { moveId: 'dead-bug', sets: 1, count: 5 }],
      effort: 'easy',
    }
    const weekly = checkCoachPlan('', choices(), [easy], MONDAY)
    expectValid(weekly, choices(), 'builder')
    for (const m of weekly.days.flatMap((d) => d.plan.moves)) expect(m.previous).toBeUndefined()
  })

  it('stays a Coach plan when the Coach made at least one day', () => {
    const weekly = checkCoachPlan({ days: [goodAnswer.days[0]] }, choices(), [], MONDAY)
    expectValid(weekly, choices(), 'coach')
    expect(weekly.days[1].focus).toBeDefined()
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
              expectValid(checkCoachPlan(hostile, c, [], MONDAY), c, null)
            }
  })
})

describe('checkCoachPlan: Effort Ratings', () => {
  const c = choices({ minutes: 45 })
  const rated = (date: string, effort: ExerciseEntry['effort'], moves: ExerciseEntry['moves'], createdAt = `${date}T10:00:00Z`): ExerciseEntry => ({
    id: `s-${date}-${createdAt}`, date, activity: 'weights', name: '', minutes: 30, kcal: 0, createdAt, moves, ...(effort ? { effort } : {}),
  })
  /** The checked Move of day `i` with this id. */
  const planned = (weekly: WeeklyPlan, i: number, moveId: string) => weekly.days[i].plan.moves.find((m) => m.moveId === moveId)!
  // Thursday before the week: no clash with Monday's legs.
  const squats = (effort: ExerciseEntry['effort'], sets = 3, count = 12) =>
    rated('2026-12-03', effort, [{ moveId: 'bodyweight-squat', sets, count }])

  it('after "easy" makes the Move harder than last time, even when the AI kept the same numbers', () => {
    const weekly = checkCoachPlan(goodAnswer, c, [squats('easy')], MONDAY)
    expectValid(weekly, c)
    expect(planned(weekly, 0, 'bodyweight-squat')).toMatchObject({ sets: 3, count: 14, previous: { sets: 3, count: 12 } })
  })

  it('after "hard" makes the Move easier than last time, even when the AI kept the same numbers', () => {
    const weekly = checkCoachPlan(goodAnswer, c, [squats('hard')], MONDAY)
    expectValid(weekly, c)
    expect(planned(weekly, 0, 'bodyweight-squat')).toMatchObject({ sets: 3, count: 10, previous: { sets: 3, count: 12 } })
  })

  it('caps the change per step whatever the AI proposes', () => {
    const big = { days: [{ ...goodAnswer.days[0], moves: [move('bodyweight-squat', 5, 20), ...goodAnswer.days[0].moves.slice(1)] }] }
    expect(planned(checkCoachPlan(big, c, [squats('easy')], MONDAY), 0, 'bodyweight-squat'))
      .toMatchObject({ sets: 4, count: 14, previous: { sets: 3, count: 12 } })
    const small = { days: [{ ...goodAnswer.days[0], moves: [move('bodyweight-squat', 1, 5), ...goodAnswer.days[0].moves.slice(1)] }] }
    expect(planned(checkCoachPlan(small, c, [squats('hard')], MONDAY), 0, 'bodyweight-squat'))
      .toMatchObject({ sets: 2, count: 10, previous: { sets: 3, count: 12 } })
    // The wrong way is not allowed either: no harder after "hard", no easier after "easy".
    expect(planned(checkCoachPlan(big, c, [squats('hard')], MONDAY), 0, 'bodyweight-squat')).toMatchObject({ sets: 3, count: 10 })
    expect(planned(checkCoachPlan(small, c, [squats('easy')], MONDAY), 0, 'bodyweight-squat')).toMatchObject({ sets: 3, count: 14 })
  })

  it('takes the AI numbers when they are a small enough step the right way', () => {
    const answer = { days: [{ ...goodAnswer.days[0], moves: [move('bodyweight-squat', 4, 12), ...goodAnswer.days[0].moves.slice(1)] }] }
    expect(planned(checkCoachPlan(answer, c, [squats('easy')], MONDAY), 0, 'bodyweight-squat'))
      .toMatchObject({ sets: 4, count: 12, previous: { sets: 3, count: 12 } })
  })

  it('after "right" keeps last time\'s numbers, and changes nothing without a rating', () => {
    const big = { days: [{ ...goodAnswer.days[0], moves: [move('bodyweight-squat', 5, 20), ...goodAnswer.days[0].moves.slice(1)] }] }
    const right = planned(checkCoachPlan(big, c, [squats('right')], MONDAY), 0, 'bodyweight-squat')
    expect(right).toMatchObject({ sets: 3, count: 12 })
    expect(right.previous).toBeUndefined()
    const unrated = planned(checkCoachPlan(goodAnswer, c, [squats(undefined)], MONDAY), 0, 'bodyweight-squat')
    expect(unrated).toMatchObject({ sets: 3, count: 12 })
    expect(unrated.previous).toBeUndefined()
    for (const m of checkCoachPlan(goodAnswer, c, [], MONDAY).days.flatMap((d) => d.plan.moves)) expect(m.previous).toBeUndefined()
  })

  it('stays within the safe ranges: no change past a limit', () => {
    const easyAtTop = planned(checkCoachPlan(goodAnswer, c, [squats('easy', 5, 20)], MONDAY), 0, 'bodyweight-squat')
    expect(easyAtTop).toMatchObject({ sets: 5, count: 20 })
    expect(easyAtTop.previous).toBeUndefined()
    // Logged numbers outside the safe ranges are measured from the nearest safe value.
    const hardOverTop = planned(checkCoachPlan(goodAnswer, c, [squats('hard', 9, 50)], MONDAY), 0, 'bodyweight-squat')
    expect(hardOverTop).toMatchObject({ sets: 4, count: 18, previous: { sets: 5, count: 20 } })
    // At the reps limit, "easy" adds a set instead.
    const answer = { days: [{ ...goodAnswer.days[0], moves: [move('bodyweight-squat', 3, 20), ...goodAnswer.days[0].moves.slice(1)] }] }
    expect(planned(checkCoachPlan(answer, c, [squats('easy', 2, 20)], MONDAY), 0, 'bodyweight-squat'))
      .toMatchObject({ sets: 3, count: 20, previous: { sets: 2, count: 20 } })
  })

  it('steps seconds for timed Moves', () => {
    const plank = rated('2026-12-03', 'easy', [{ moveId: 'forearm-plank', sets: 3, count: 30 }])
    const weekly = checkCoachPlan(goodAnswer, c, [plank], MONDAY)
    expect(planned(weekly, 2, 'forearm-plank')).toMatchObject({ sets: 3, count: 35, previous: { sets: 3, count: 30 } })
  })

  it('uses the latest rated session with the Move, and leaves Moves never done in a rated session alone', () => {
    const sessions = [
      rated('2026-12-01', 'hard', [{ moveId: 'bodyweight-squat', sets: 3, count: 12 }]),
      rated('2026-12-02', 'easy', [{ moveId: 'bodyweight-squat', sets: 2, count: 10 }]),
      rated('2026-12-03', undefined, [{ moveId: 'bodyweight-squat', sets: 4, count: 16 }]), // unrated: skipped
      rated('2026-12-04', 'hard', [{ moveId: 'knee-push-up', sets: 3, count: 12 }]),
    ]
    const weekly = checkCoachPlan(goodAnswer, c, sessions, MONDAY)
    expectValid(weekly, c)
    // Squats were last rated "easy" at 2×10; the AI's 3×12 is one step up.
    expect(planned(weekly, 0, 'bodyweight-squat')).toMatchObject({ sets: 3, count: 12, previous: { sets: 2, count: 10 } })
    // Glute bridges were never done in a rated session: the AI's numbers stand, with no previous values.
    const bridge = planned(weekly, 0, 'glute-bridge')
    expect(bridge).toMatchObject({ sets: 3, count: 12 })
    expect(bridge.previous).toBeUndefined()
  })

  it('adjusts Moves of a builder-filled day only from their own rated history', () => {
    // Wednesday's answer is too thin, so the builder fills it; its Moves were all done "easy" at 1×5.
    const thin = { days: [goodAnswer.days[0], { date: '2026-12-09', moves: [move('knee-push-up')] }, goodAnswer.days[2]] }
    const plain = checkCoachPlan(thin, c, [], MONDAY)
    const filled = plain.days[1].plan.moves.filter((m) => !getMove(m.moveId)!.warmUp && !getMove(m.moveId)!.coolDown)
    expect(filled.length).toBeGreaterThan(0)
    const rest = filled.slice(1).map((m) => m.moveId)
    const first = filled[0]
    const session = rated('2026-12-01', 'easy', [{ moveId: first.moveId, sets: 1, count: getMove(first.moveId)!.countMode === 'seconds' ? 10 : 5 }])
    const weekly = checkCoachPlan(thin, c, [session], MONDAY)
    expectValid(weekly, c)
    const adjusted = planned(weekly, 1, first.moveId)
    expect(adjusted.previous).toEqual({ sets: 1, count: session.moves![0].count })
    expect(adjusted.sets + adjusted.count).toBeGreaterThan(1 + session.moves![0].count)
    // Moves without rated history keep the builder's numbers.
    for (const id of rest) expect(planned(weekly, 1, id)?.previous).toBeUndefined()
  })

  it('orders sessions on the same day by when they were logged', () => {
    const sessions = [
      rated('2026-12-03', 'easy', [{ moveId: 'bodyweight-squat', sets: 3, count: 12 }], '2026-12-03T18:00:00Z'),
      rated('2026-12-03', 'hard', [{ moveId: 'bodyweight-squat', sets: 3, count: 12 }], '2026-12-03T07:00:00Z'),
    ]
    expect(planned(checkCoachPlan(goodAnswer, c, sessions, MONDAY), 0, 'bodyweight-squat').count).toBe(14)
  })

  it('holds the safe ranges and time for every rating and choice, with a hostile answer', () => {
    const hostile = { days: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${String(7 + i).padStart(2, '0')}`,
      moves: [move('push-up', 99, 999, 999), move('goblet-squat', -1, 0, -1), move('mountain-climber', 9, 9, 9), move('dead-bug', 9, 99, 999), move('bird-dog'), move('side-plank')],
    })) }
    for (const effort of ['easy', 'right', 'hard'] as const) {
      const sessions = [rated('2026-12-01', effort, [{ moveId: 'push-up', sets: 40, count: 900 }, { moveId: 'side-plank', sets: 1, count: 1 }])]
      for (const minutes of [15, 30, 45])
        for (const goal of ['lose', 'stretch'] as const) {
          const cc = choices({ minutes, goal, equipment: 'dumbbell', level: 'intermediate', weekdays: [0, 1, 2, 3, 4, 5] })
          const weekly = checkCoachPlan(hostile, cc, sessions, MONDAY)
          expectValid(weekly, cc, null)
          for (const m of weekly.days.flatMap((d) => d.plan.moves)) {
            if (!m.previous) continue
            // Never more than one step up; down, fitting the time may take off more sets.
            expect(m.sets - m.previous.sets).toBeLessThanOrEqual(1)
            expect(Math.abs(m.count - m.previous.count)).toBeLessThanOrEqual(5)
            if (effort === 'hard') expect(m.sets).toBeLessThanOrEqual(m.previous.sets)
            expect(effort).not.toBe('right')
          }
        }
    }
  })
})
