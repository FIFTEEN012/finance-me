import { describe, expect, it } from 'vitest'
import { withDayStatus } from './marathonProgress'
import type { ScheduleWeek } from './marathonSchedule'

const weeks: ScheduleWeek[] = [
  {
    entries: [
      { date: '2026-12-08', kind: 'easy', distanceKm: 3 },
      { date: '2026-12-10', kind: 'easy', distanceKm: 3 },
      { date: '2026-12-13', kind: 'long', distanceKm: 5 },
    ],
  },
  { entries: [{ date: '2026-12-15', kind: 'easy', distanceKm: 3 }] },
]

const statuses = (sessions: { date: string; activity: string }[], today: string) =>
  withDayStatus(weeks, sessions, today).map((w) => w.entries.map((e) => e.status))

describe('withDayStatus', () => {
  it('marks a day done when a run was logged on it, missed when it passed without one', () => {
    expect(statuses([{ date: '2026-12-08', activity: 'run' }], '2026-12-13')).toEqual([
      ['done', 'missed', 'upcoming'],
      ['upcoming'],
    ])
  })

  it('does not count another Session Type as a run', () => {
    expect(statuses([{ date: '2026-12-08', activity: 'cycle' }], '2026-12-09')[0][0]).toBe('missed')
  })

  it('counts a run logged today as done', () => {
    expect(statuses([{ date: '2026-12-13', activity: 'run' }], '2026-12-13')[0][2]).toBe('done')
  })

  it('keeps what the schedule says about each day', () => {
    expect(withDayStatus(weeks, [], '2026-12-07')[0].entries[2]).toEqual({
      date: '2026-12-13',
      kind: 'long',
      distanceKm: 5,
      status: 'upcoming',
    })
  })
})
