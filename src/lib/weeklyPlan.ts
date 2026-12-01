import type { ExerciseEntry, WeeklyPlan, WeeklyPlanChoices, WeeklyPlanDay, WorkoutPlan } from '@/types'
import { getMove, type MoveGroup, type TrainingFocus } from '@/lib/moves'
import { addDays } from '@/lib/dates'
import { buildWorkoutPlan } from '@/lib/workoutBuilder'
import { planMinutes } from '@/lib/workoutPlan'

/** How many days a Weekly Plan covers, counted from its start date. */
export const WEEK_LENGTH = 7
export const MIN_TRAINING_DAYS = 2
export const MAX_TRAINING_DAYS = 6
/** How far back the Workout Sessions a Weekly Plan is planned from go (builder and Coach alike). */
export const RECENT_SESSION_DAYS = 28

/** Body parts taken in turn from one training day to the next, so no two days in a row train the same part. */
const FOCUS_TURNS: TrainingFocus[] = ['lower', 'upper', 'core', 'cardio', 'full']

const GROUP_FOCUS: Record<MoveGroup, TrainingFocus | null> = {
  legs: 'lower',
  chest: 'upper',
  back: 'upper',
  shoulders: 'upper',
  arms: 'upper',
  core: 'core',
  cardio: 'cardio',
  stretch: null,
}

/** Day of the week of a YYYY-MM-DD date, 0 = Sunday. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

/** The body part a Workout Session trained most, or null (a quick log, or stretching only). */
function sessionFocus(entry: ExerciseEntry): TrainingFocus | null {
  const counts = new Map<TrainingFocus, number>()
  for (const m of entry.moves ?? []) {
    const group = getMove(m.moveId)?.group
    const focus = group ? GROUP_FOCUS[group] : null
    if (focus) counts.set(focus, (counts.get(focus) ?? 0) + 1)
  }
  let best: TrainingFocus | null = null
  for (const [focus, n] of counts) if (!best || n > counts.get(best)!) best = focus
  return best
}

/** The body part the latest Workout Session with Moves trained, or null. */
function lastTrainedFocus(sessions: ExerciseEntry[]): TrainingFocus | null {
  const latestFirst = [...sessions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )
  for (const s of latestFirst) {
    const focus = sessionFocus(s)
    if (focus) return focus
  }
  return null
}

/**
 * The plan shortened until it fits `minutes`: main Moves are dropped from the
 * end first (the warm-up and cool-down are kept while anything else is left).
 */
export function fitPlanToMinutes(plan: WorkoutPlan, minutes: number): WorkoutPlan {
  let moves = plan.moves
  while (moves.length > 1 && planMinutes({ ...plan, moves }) > minutes) {
    const last = moves.findLastIndex((m) => {
      const move = getMove(m.moveId)
      return !move?.warmUp && !move?.coolDown
    })
    const drop = last >= 0 ? last : moves.length - 1
    moves = moves.filter((_, i) => i !== drop)
  }
  return moves === plan.moves ? plan : { ...plan, moves }
}

/**
 * A Weekly Plan made by the rule-based builder (ADR-0004: also what the Coach
 * falls back to): one Workout Plan per chosen weekday among the 7 days from
 * `startDate`, each within the chosen minutes. Training days take body parts
 * in turn, starting after the one the latest Workout Session trained.
 */
export function makeWeeklyPlan(
  choices: WeeklyPlanChoices,
  recentSessions: ExerciseEntry[],
  startDate: string,
): WeeklyPlan {
  const last = lastTrainedFocus(recentSessions)
  let turn = last ? (FOCUS_TURNS.indexOf(last) + 1) % FOCUS_TURNS.length : 0
  const days: WeeklyPlanDay[] = []
  for (let i = 0; i < WEEK_LENGTH; i++) {
    const date = addDays(startDate, i)
    if (!choices.weekdays.includes(weekdayOf(date))) continue
    const focus = FOCUS_TURNS[turn]
    turn = (turn + 1) % FOCUS_TURNS.length
    const plan = fitPlanToMinutes(
      buildWorkoutPlan({
        goal: choices.goal,
        focus,
        minutes: choices.minutes,
        level: choices.level,
        equipment: choices.equipment,
      }),
      choices.minutes,
    )
    days.push(choices.goal === 'stretch' ? { date, plan } : { date, focus, plan })
  }
  return {
    id: crypto.randomUUID(),
    startDate,
    choices,
    source: 'builder',
    days,
    createdAt: new Date().toISOString(),
  }
}

export type WeekDayStatus = 'done' | 'todo' | 'rest'

export interface WeekViewDay {
  date: string
  isToday: boolean
  status: WeekDayStatus
  /** The training day, absent on a rest day. */
  day?: WeeklyPlanDay
}

export interface WeekView {
  days: WeekViewDay[]
  /** Today's training day, or null on a rest day or outside the week. */
  today: WeeklyPlanDay | null
  /** True once all 7 days have passed: time to plan a new week. */
  over: boolean
}

/** The 7 days of a Weekly Plan as the page shows them on `today`. Missed days stay in place, still to do. */
export function weekView(weekly: WeeklyPlan, today: string): WeekView {
  const days: WeekViewDay[] = []
  for (let i = 0; i < WEEK_LENGTH; i++) {
    const date = addDays(weekly.startDate, i)
    const day = weekly.days.find((d) => d.date === date)
    days.push({
      date,
      isToday: date === today,
      status: !day ? 'rest' : day.sessionId ? 'done' : 'todo',
      ...(day ? { day } : {}),
    })
  }
  return {
    days,
    today: weekly.days.find((d) => d.date === today) ?? null,
    over: today > addDays(weekly.startDate, WEEK_LENGTH - 1),
  }
}
