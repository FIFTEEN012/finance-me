import type { ScheduleEntry, ScheduleWeek } from './marathonSchedule'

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
