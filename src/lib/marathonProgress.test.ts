import { describe, expect, it } from 'vitest'
import { raceDayError, summarizeProgress, withDayStatus } from './marathonProgress'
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

describe('summarizeProgress', () => {
  const training: ScheduleWeek[] = [
    ...weeks,
    { entries: [{ date: '2026-12-20', kind: 'race', distanceKm: 10 }] },
  ]
  const run = (date: string, distanceKm?: number) => ({ date, activity: 'run', distanceKm })
  const summary = (sessions: ReturnType<typeof run>[], today: string, distance: 'full' | 'half' | '10k' = 'half') =>
    summarizeProgress({ distance, raceDay: '2026-12-20', schedule: { weeks: training } }, sessions, today)

  it('compares the distance run with what the plan asked for up to now', () => {
    expect(summary([run('2026-12-08', 3.2), run('2026-12-09', 2)], '2026-12-13')).toMatchObject({
      runKm: 5.2,
      plannedKm: 6,
      totalKm: 14,
      doneDays: 1,
      missedDays: 1,
    })
  })

  it("includes today's planned distance only once today's run is logged", () => {
    expect(summary([run('2026-12-13', 5)], '2026-12-13').plannedKm).toBe(11)
  })

  it('leaves out runs from before the plan, the race itself and other exercise', () => {
    const sessions = [run('2026-12-01', 8), run('2026-12-20', 10), { date: '2026-12-08', activity: 'cycle', distanceKm: 20 }]
    expect(summary(sessions, '2026-12-21').runKm).toBe(0)
  })

  it('counts the runs that have no distance, which the total cannot include', () => {
    expect(summary([run('2026-12-08'), run('2026-12-10', 3)], '2026-12-11')).toMatchObject({
      runKm: 3,
      runsWithoutDistance: 1,
    })
  })

  it('suggests the next shorter distance when many days are missed', () => {
    expect(summary([], '2026-12-14').shorterGoal).toEqual({ distance: '10k' })
    expect(summary([], '2026-12-14', 'full').shorterGoal).toEqual({ distance: 'half' })
  })

  it('has no shorter distance to name below 10K', () => {
    expect(summary([], '2026-12-14', '10k').shorterGoal).toEqual({ distance: null })
  })

  it('suggests nothing for a few missed days or a small share of them', () => {
    expect(summary([], '2026-12-11').shorterGoal).toBeNull()
    expect(summary([run('2026-12-13', 5), run('2026-12-15', 3)], '2026-12-16').shorterGoal).toBeNull()
  })

  it('judges missed days against how many have passed', () => {
    const dates = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => `2027-01-0${d}`)
    const plan = {
      distance: 'half' as const,
      raceDay: '2027-03-01',
      schedule: { weeks: [{ entries: dates.map((date) => ({ date, kind: 'easy' as const, distanceKm: 3 })) }] },
    }
    const ran = (n: number) => dates.slice(0, n).map((date) => run(date, 3))
    expect(summarizeProgress(plan, ran(5), '2027-01-09').shorterGoal).toBeNull() // 3 of 8
    expect(summarizeProgress(plan, ran(4), '2027-01-09').shorterGoal).not.toBeNull() // 4 of 8
  })

  it('suggests nothing once Race Day has come', () => {
    expect(summary([], '2026-12-20').shorterGoal).toBeNull()
  })
})

describe('raceDayError', () => {
  it('requires a date after today and no more than two years away', () => {
    expect(raceDayError('', '2026-12-07')).not.toBeNull()
    expect(raceDayError('2026-12-07', '2026-12-07')).not.toBeNull()
    expect(raceDayError('2026-12-08', '2026-12-07')).toBeNull()
    expect(raceDayError('2028-12-06', '2026-12-07')).toBeNull()
    expect(raceDayError('2030-01-01', '2026-12-07')).not.toBeNull()
  })
})
