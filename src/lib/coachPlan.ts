import type { ExerciseEntry, PlanMove, WeeklyPlan, WeeklyPlanChoices, WeeklyPlanDay, WorkoutPlan } from '@/types'
import {
  FOCUS_GROUPS,
  coolDownMoves,
  filterMoves,
  getMove,
  movesForFocus,
  warmUpMoves,
  type Move,
  type MoveGroup,
  type TrainingFocus,
} from '@/lib/moves'
import { addDays } from '@/lib/supplies'
import { MAX_MAIN_MOVES, buildWorkoutPlan } from '@/lib/workoutBuilder'
import { planMoveFor } from '@/lib/workoutPlan'
import { WEEK_LENGTH, fitPlanToMinutes, weekdayOf } from '@/lib/weeklyPlan'

interface Range {
  min: number
  max: number
}

/**
 * Safe ranges for the numbers of a Coach plan (ADR-0004): whatever the AI
 * says, every Move ends up inside these. They hold the library's recommended
 * values and every builder prescription.
 */
export const COACH_LIMITS: { sets: Range; reps: Range; seconds: Range; restSeconds: Range } = {
  sets: { min: 1, max: 5 },
  reps: { min: 5, max: 20 },
  seconds: { min: 10, max: 60 },
  restSeconds: { min: 0, max: 120 },
}

/** A Coach day with fewer main Moves than this is too thin and is made by the builder instead. */
export const MIN_COACH_MOVES = 3

/** Groups that count as a body part for "not the same part two days in a row". */
const BODY_PARTS: MoveGroup[] = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core']
/** Focuses the builder takes in turn for a day it fills in. */
const FILL_FOCUSES: TrainingFocus[] = ['lower', 'upper', 'core', 'cardio', 'full']

const EQUIPMENT_FOR = {
  bodyweight: ['bodyweight'],
  dumbbell: ['bodyweight', 'dumbbell'],
} as const

/** The AI's answer as date → its raw Moves for that day; empty when the answer is unusable. */
function answerDays(raw: unknown): Map<string, unknown[]> {
  let answer = raw
  if (typeof answer === 'string') {
    try {
      answer = JSON.parse(answer)
    } catch {
      return new Map()
    }
  }
  const days = (answer as { days?: unknown } | null)?.days
  const byDate = new Map<string, unknown[]>()
  if (!Array.isArray(days)) return byDate
  for (const day of days) {
    const { date, moves } = (day ?? {}) as { date?: unknown; moves?: unknown }
    if (typeof date === 'string' && Array.isArray(moves) && !byDate.has(date)) byDate.set(date, moves)
  }
  return byDate
}

function clampInt(value: unknown, range: Range, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback
  return Math.min(range.max, Math.max(range.min, n))
}

/** One Move of the AI's answer as a plan Move with safe numbers, or null when it is not a Move the plan may use. */
function checkedMove(raw: unknown, allowed: Set<string>): PlanMove | null {
  const { moveId, sets, count, restSeconds } = (raw ?? {}) as Record<string, unknown>
  if (typeof moveId !== 'string' || !allowed.has(moveId)) return null
  const move = getMove(moveId)!
  const countRange = move.countMode === 'seconds' ? COACH_LIMITS.seconds : COACH_LIMITS.reps
  return {
    moveId,
    sets: clampInt(sets, COACH_LIMITS.sets, move.recommended.sets),
    count: clampInt(count, countRange, move.recommended.count),
    restSeconds: clampInt(restSeconds, COACH_LIMITS.restSeconds, move.recommended.restSeconds),
  }
}

/** The body parts a list of Moves trains. */
function bodyParts(moveIds: string[]): Set<MoveGroup> {
  const parts = new Set<MoveGroup>()
  for (const id of moveIds) {
    const group = getMove(id)?.group
    if (group && BODY_PARTS.includes(group)) parts.add(group)
  }
  return parts
}

interface Frame {
  warmUp: PlanMove[]
  coolDown: PlanMove[]
  /** Moves the Coach may choose as main Moves. */
  allowed: Set<string>
}

/** The warm-up, cool-down and main Moves allowed for these choices, as the builder frames its plans. */
function frameFor(choices: WeeklyPlanChoices): Frame {
  if (choices.goal === 'stretch') {
    const warm = warmUpMoves()[0]
    const cool = coolDownMoves().at(-1)!
    const stretches = filterMoves({ group: 'stretch' }).filter((m) => m !== warm && m !== cool)
    return { warmUp: [planMoveFor(warm)], coolDown: [planMoveFor(cool)], allowed: new Set(stretches.map((m) => m.id)) }
  }
  const warm = warmUpMoves()
  const main: Move[] = movesForFocus('full', choices.level, [...EQUIPMENT_FOR[choices.equipment]])
  return {
    warmUp: warm.map(planMoveFor),
    coolDown: coolDownMoves().filter((m) => !warm.includes(m)).map(planMoveFor),
    allowed: new Set(main.map((m) => m.id)),
  }
}

/**
 * The Coach's Moves for one day as a Workout Plan within the minutes, or null
 * when too few usable Moves are left (the builder then makes the day).
 * Moves are dropped from the end to fit the time; only when that leaves too
 * few, every Move's sets are capped lower instead.
 */
function coachDay(rawMoves: unknown[], frame: Frame, blocked: Set<MoveGroup>, base: WorkoutPlan, minutes: number): WorkoutPlan | null {
  const main: PlanMove[] = []
  for (const raw of rawMoves) {
    const m = checkedMove(raw, frame.allowed)
    if (!m || main.some((x) => x.moveId === m.moveId)) continue
    if (blocked.has(getMove(m.moveId)!.group)) continue
    main.push(m)
    if (main.length === MAX_MAIN_MOVES) break
  }
  if (main.length < MIN_COACH_MOVES) return null
  const frameSize = frame.warmUp.length + frame.coolDown.length
  for (let cap = Math.max(...main.map((m) => m.sets)); cap >= 1; cap--) {
    const capped = main.map((m) => ({ ...m, sets: Math.min(m.sets, cap) }))
    const plan = fitPlanToMinutes(
      { activity: base.activity, format: base.format, moves: [...frame.warmUp, ...capped, ...frame.coolDown] },
      minutes,
    )
    if (plan.moves.length - frameSize >= MIN_COACH_MOVES) return plan
  }
  return null
}

/** A builder-made day whose focus trains none of the `blocked` body parts, taking focuses in turn after `lastFocus`. */
function builderDay(choices: WeeklyPlanChoices, blocked: Set<MoveGroup>, lastFocus: TrainingFocus | null) {
  const start = lastFocus ? FILL_FOCUSES.indexOf(lastFocus) + 1 : 0
  const turns = FILL_FOCUSES.map((_, i) => FILL_FOCUSES[(start + i) % FILL_FOCUSES.length])
  const focus = turns.find((f) => !FOCUS_GROUPS[f].some((g) => blocked.has(g))) ?? 'cardio'
  const plan = fitPlanToMinutes(
    buildWorkoutPlan({ goal: choices.goal, focus, minutes: choices.minutes, level: choices.level, equipment: choices.equipment }),
    choices.minutes,
  )
  return { focus, plan }
}

/**
 * The plan checker (ADR-0004): turns whatever the Coach (AI) answered — a
 * JSON string or a parsed value, valid or not — into a valid Weekly Plan for
 * `choices` starting on `startDate`. Every training day uses only library
 * Moves that fit the equipment and level, with sets, reps/seconds and rest in
 * COACH_LIMITS, framed by the library's warm-up and cool-down, and takes no
 * longer than the chosen minutes. No day trains a body part the day before
 * trained (`recentSessions` cover the days before the week). A day the
 * answer leaves out or leaves too thin — or every day, when the answer is
 * unusable — is made by the rule-based builder instead.
 */
export function checkCoachPlan(
  raw: unknown,
  choices: WeeklyPlanChoices,
  recentSessions: ExerciseEntry[],
  startDate: string,
): WeeklyPlan {
  const answer = answerDays(raw)
  const frame = frameFor(choices)
  // Activity (for kcal) and format follow the goal, as in a builder plan.
  const base = buildWorkoutPlan({ goal: choices.goal, focus: 'full', minutes: choices.minutes, level: choices.level, equipment: choices.equipment })
  const trainedOn = new Map<string, Set<MoveGroup>>()
  const addTrained = (date: string, moveIds: string[]) =>
    trainedOn.set(date, new Set([...(trainedOn.get(date) ?? []), ...bodyParts(moveIds)]))
  for (const s of recentSessions) addTrained(s.date, (s.moves ?? []).map((m) => m.moveId))

  const days: WeeklyPlanDay[] = []
  let lastFill: TrainingFocus | null = null
  for (let i = 0; i < WEEK_LENGTH; i++) {
    const date = addDays(startDate, i)
    if (!choices.weekdays.includes(weekdayOf(date))) continue
    const blocked = trainedOn.get(addDays(date, -1)) ?? new Set<MoveGroup>()
    const coached = coachDay(answer.get(date) ?? [], frame, blocked, base, choices.minutes)
    let day: WeeklyPlanDay
    if (coached) {
      day = { date, plan: coached }
    } else {
      const filled = builderDay(choices, blocked, lastFill)
      lastFill = filled.focus
      day = choices.goal === 'stretch' ? { date, plan: filled.plan } : { date, focus: filled.focus, plan: filled.plan }
    }
    addTrained(date, day.plan.moves.map((m) => m.moveId))
    days.push(day)
  }

  return {
    id: crypto.randomUUID(),
    startDate,
    choices,
    source: 'coach',
    days,
    createdAt: new Date().toISOString(),
  }
}
