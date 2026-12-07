import { addDays, isIsoDate } from './dates'
import type { RaceDistance, ScheduleEntry, ScheduleWeek } from './marathonSchedule'

export type DayStatus = 'done' | 'missed' | 'upcoming'

export interface ScheduleWeekProgress {
  entries: (ScheduleEntry & { status: DayStatus })[]
}

/**
 * The schedule with each day's status, worked out from the logged Workout
 * Sessions and today's date; nothing about it is stored. A day is done when a
 * run was logged on it, and missed when it passed without one.
 */
export function withDayStatus(
  weeks: ScheduleWeek[],
  sessions: { date: string; activity: string }[],
  today: string,
): ScheduleWeekProgress[] {
  const runDates = new Set(sessions.filter((s) => s.activity === 'run').map((s) => s.date))
  return weeks.map((week) => ({
    entries: week.entries.map((entry) => ({
      ...entry,
      status: runDates.has(entry.date) ? 'done' : entry.date < today ? 'missed' : 'upcoming',
    })),
  }))
}

/** "Many" missed training days: at least this many, and at least this share of those passed. */
const MANY_MISSED = { days: 3, share: 0.4 }

const SHORTER: Record<RaceDistance, RaceDistance | null> = { full: 'half', half: '10k', '10k': null }

export interface ProgressSummary {
  /** Distance logged on runs since the plan's first day, the race itself left out. */
  runKm: number
  /** Planned distance of the training days passed, and of today once run. */
  plannedKm: number
  /** Planned distance of every training day. */
  totalKm: number
  doneDays: number
  missedDays: number
  runsWithoutDistance: number
  /** Set when so many days are missed that a shorter goal is worth considering; the plan is not changed. */
  shorterGoal: { distance: RaceDistance | null } | null
}

const roundTo2 = (km: number) => Math.round(km * 100) / 100

export function summarizeProgress(
  plan: { raceDay: string; distance: RaceDistance; schedule: { weeks: ScheduleWeek[] } },
  sessions: { date: string; activity: string; distanceKm?: number }[],
  today: string,
): ProgressSummary {
  const training = withDayStatus(plan.schedule.weeks, sessions, today)
    .flatMap((w) => w.entries)
    .filter((e) => e.kind !== 'race')
  const start = training[0]?.date
  const runs = sessions.filter(
    (s) => s.activity === 'run' && start !== undefined && s.date >= start && s.date <= today && s.date < plan.raceDay,
  )
  const doneDays = training.filter((e) => e.status === 'done').length
  const missedDays = training.filter((e) => e.status === 'missed').length
  const sumKm = (entries: { distanceKm?: number }[]) => roundTo2(entries.reduce((sum, e) => sum + (e.distanceKm ?? 0), 0))
  const manyMissed =
    missedDays >= MANY_MISSED.days && missedDays >= (missedDays + doneDays) * MANY_MISSED.share

  return {
    runKm: sumKm(runs),
    plannedKm: sumKm(training.filter((e) => e.date < today || e.status === 'done')),
    totalKm: sumKm(training),
    doneDays,
    missedDays,
    runsWithoutDistance: runs.filter((s) => s.distanceKm === undefined).length,
    shorterGoal: manyMissed && today < plan.raceDay ? { distance: SHORTER[plan.distance] } : null,
  }
}

/** The furthest ahead a Race Day may be set. */
const MAX_DAYS_AHEAD = 730

/** Why a Race Day cannot be used, in the user's words, or null when it can. */
export function raceDayError(raceDay: string, today: string): string | null {
  if (!isIsoDate(raceDay)) return 'เลือกวันแข่ง'
  if (raceDay <= today) return 'วันแข่งต้องอยู่หลังวันนี้'
  if (raceDay > addDays(today, MAX_DAYS_AHEAD)) return 'วันแข่งต้องอยู่ภายใน 2 ปี'
  return null
}
