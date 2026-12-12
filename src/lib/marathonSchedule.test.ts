import { describe, expect, it } from 'vitest'
import { buildMarathonSchedule, type ScheduleInput } from './marathonSchedule'

// 2026-12-07 is a Monday; 2027-04-04 is a Sunday 16 weeks and 6 days later.
const base: ScheduleInput = {
  raceDay: '2027-04-04',
  distance: 'full',
  level: 'intermediate',
  runWeekdays: [2, 4, 6], // Tuesday, Thursday, Saturday
  today: '2026-12-07',
}

const entriesOf = (input: ScheduleInput) => buildMarathonSchedule(input).weeks.flatMap((w) => w.entries)

describe('Marathon schedule', () => {
  it('has Race Day as its own entry, with the race distance', () => {
    const race = entriesOf(base).filter((e) => e.kind === 'race')
    expect(race).toEqual([{ date: '2027-04-04', kind: 'race', distanceKm: 42.195 }])
  })
})

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

describe('Marathon schedule weeks', () => {
  it('runs only on the chosen weekdays, from today up to the day before Race Day', () => {
    const runs = entriesOf(base).filter((e) => e.kind !== 'race')
    expect(runs.length).toBeGreaterThan(0)
    for (const r of runs) {
      expect([2, 4, 6]).toContain(weekdayOf(r.date))
      expect(r.date >= base.today).toBe(true)
      expect(r.date < base.raceDay).toBe(true)
    }
  })

  it('puts one long run in each build week, on the last chosen weekday of the week (weeks start Monday)', () => {
    const weeks = buildMarathonSchedule(base).weeks
    const buildWeeks = weeks.slice(0, -2)
    for (const w of buildWeeks) {
      const longs = w.entries.filter((e) => e.kind === 'long')
      expect(longs).toHaveLength(1)
      expect(weekdayOf(longs[0].date)).toBe(6)
    }
    // Sunday counts as the last day of the week
    const sunday = buildMarathonSchedule({ ...base, runWeekdays: [1, 3, 0] }).weeks[2]
    expect(weekdayOf(sunday.entries.find((e) => e.kind === 'long')!.date)).toBe(0)
  })
})

describe('Marathon schedule long run', () => {
  const longest = (input: ScheduleInput) =>
    Math.max(...entriesOf(input).filter((e) => e.kind === 'long').map((e) => e.distanceKm))

  it.each([
    ['full', 'intermediate', 32],
    ['half', 'intermediate', 18],
    ['10k', 'intermediate', 12],
    ['full', 'beginner', 30],
    ['half', 'beginner', 16],
    ['10k', 'beginner', 10],
  ] as const)('peaks near the target for %s, %s: %s km', (distance, level, peak) => {
    // 30 weeks is more than enough for any distance
    const input = { ...base, distance, level, raceDay: '2027-07-04' }
    expect(longest(input)).toBe(peak)
  })
})

describe('Marathon schedule taper', () => {
  const total = (w: { entries: { kind: string; distanceKm: number }[] }) =>
    w.entries.filter((e) => e.kind !== 'race').reduce((sum, e) => sum + e.distanceKm, 0)
  const longRuns = (w: { entries: { kind: string }[] }) => w.entries.filter((e) => e.kind === 'long')

  it('eases the last two weeks for the full distance, with no long run in the race week', () => {
    const weeks = buildMarathonSchedule({ ...base, raceDay: '2027-07-04' }).weeks
    const [lastBuild, taper, raceWeek] = weeks.slice(-3)
    expect(total(taper)).toBeLessThanOrEqual(total(lastBuild) * 0.75)
    expect(total(raceWeek)).toBeLessThanOrEqual(total(lastBuild) * 0.5)
    expect(longRuns(taper)).toHaveLength(1)
    expect(longRuns(raceWeek)).toHaveLength(0)
  })

  it('eases only the race week for the half and the 10K', () => {
    for (const distance of ['half', '10k'] as const) {
      const weeks = buildMarathonSchedule({ ...base, distance, raceDay: '2027-07-04' }).weeks
      const [lastBuild, raceWeek] = weeks.slice(-2)
      expect(longRuns(lastBuild)).toHaveLength(1)
      expect(lastBuild.entries.find((e) => e.kind === 'long')!.distanceKm).toBe(
        distance === 'half' ? 18 : 12,
      )
      expect(total(raceWeek)).toBeLessThanOrEqual(total(lastBuild) * 0.5)
    }
  })
})

describe('Marathon schedule tempo and interval days', () => {
  const far = { ...base, raceDay: '2027-07-04' }
  const isQuality = (e: { kind: string }) => e.kind === 'tempo' || e.kind === 'interval'
  const countsIn = (input: ScheduleInput) =>
    buildMarathonSchedule(input).weeks.map((w) => w.entries.filter(isQuality).length)
  const kindsIn = (input: ScheduleInput) => entriesOf(input).filter(isQuality).map((e) => e.kind)

  it('puts one in each build week for an intermediate runner, none in taper weeks', () => {
    const counts = countsIn(far)
    expect(counts.slice(0, -2).every((n) => n === 1)).toBe(true)
    expect(counts.slice(-2)).toEqual([0, 0])
  })

  it('takes turns, tempo first', () => {
    expect(kindsIn(far).slice(0, 4)).toEqual(['tempo', 'interval', 'tempo', 'interval'])
  })

  it('stays at one a week with five run days', () => {
    expect(Math.max(...countsIn({ ...far, runWeekdays: [1, 2, 3, 5, 0] }))).toBe(1)
  })

  it('starts a beginner in the fourth week, with tempo', () => {
    const beginner: ScheduleInput = { ...far, level: 'beginner' }
    expect(countsIn(beginner).slice(0, 5)).toEqual([0, 0, 0, 1, 1])
    expect(kindsIn(beginner)[0]).toBe('tempo')
  })

  it('is long enough to warm up in: 4 km for a beginner, 5 km above that', () => {
    const shortest = (input: ScheduleInput) => Math.min(...entriesOf(input).filter(isQuality).map((e) => e.distanceKm))
    expect(shortest({ ...far, distance: '10k', level: 'beginner' })).toBeGreaterThanOrEqual(4)
    expect(shortest({ ...far, distance: '10k' })).toBeGreaterThanOrEqual(5)
  })

  it('comes before the long run', () => {
    for (const w of buildMarathonSchedule(far).weeks.slice(0, -2)) {
      const quality = w.entries.find(isQuality)!
      expect(quality.date < w.entries.find((e) => e.kind === 'long')!.date).toBe(true)
    }
  })

  it('marks the plan as having them, so an older plan can be told apart', () => {
    expect(buildMarathonSchedule(far).version).toBe(2)
  })
})

describe('Marathon schedule with too little time', () => {
  // 2026-12-07 + 84 days = 2027-03-01 (12 weeks)
  const twelveWeeks = { ...base, raceDay: '2027-03-01' }

  it('reports nothing when there is enough time', () => {
    expect(buildMarathonSchedule(base).shortage).toBeNull()
  })

  it('reports the shortage and suggests the half when the full has 12 weeks', () => {
    const result = buildMarathonSchedule(twelveWeeks)
    expect(result.shortage).toEqual({ weeksAvailable: 12, weeksNeeded: 16, suggestedDistance: 'half' })
    expect(result.weeks.length).toBeGreaterThan(0)
  })

  it('suggests the 10K when even the half does not fit', () => {
    const result = buildMarathonSchedule({ ...twelveWeeks, raceDay: '2027-02-01' }) // 8 weeks
    expect(result.shortage?.suggestedDistance).toBe('10k')
  })

  it('has nothing smaller to suggest for a 10K, and still returns a plan', () => {
    const result = buildMarathonSchedule({ ...base, distance: '10k', raceDay: '2027-01-04' }) // 4 weeks
    expect(result.shortage).toEqual({ weeksAvailable: 4, weeksNeeded: 6, suggestedDistance: null })
    expect(entriesOf({ ...base, distance: '10k', raceDay: '2027-01-04' }).some((e) => e.kind === 'long')).toBe(true)
  })

  it('does not push the long run past its best so far by more than a few kilometres a week', () => {
    const longs = buildMarathonSchedule({ ...twelveWeeks, raceDay: '2027-01-18' }) // 6 weeks, full
      .weeks.flatMap((w) => w.entries.filter((e) => e.kind === 'long').map((e) => e.distanceKm))
    for (let i = 1; i < longs.length; i++) {
      expect(longs[i] - Math.max(...longs.slice(0, i))).toBeLessThanOrEqual(3)
    }
  })
})

describe('Marathon schedule long run growth', () => {
  const far = { ...base, raceDay: '2027-07-04' }
  const longs = (input: ScheduleInput) =>
    buildMarathonSchedule(input).weeks.flatMap((w) => w.entries.filter((e) => e.kind === 'long').map((e) => e.distanceKm))

  it('starts gentle and eases every fourth week before growing again', () => {
    const l = longs(far).slice(0, 9)
    expect(l[0]).toBe(5)
    expect(l[3]).toBeLessThan(l[2])
    expect(l[7]).toBeLessThan(l[6])
    expect(l[1]).toBeGreaterThan(l[0])
    expect(l[2]).toBeGreaterThan(l[1])
    expect(l[4]).toBeGreaterThan(l[2]) // growth carries on past the easier week
    expect(l[8]).toBeGreaterThan(l[6])
  })

  it('starts near the longest recent run when the caller passes runs', () => {
    const recentRuns = [
      { date: '2026-12-01', distanceKm: 12 },
      { date: '2026-12-03', distanceKm: 6 },
    ]
    expect(longs({ ...far, recentRuns })[0]).toBe(12)
  })

  it('ignores runs older than four weeks and never starts above the peak', () => {
    expect(longs({ ...far, recentRuns: [{ date: '2026-10-01', distanceKm: 20 }] })[0]).toBe(5)
    expect(longs({ ...far, distance: '10k', recentRuns: [{ date: '2026-12-01', distanceKm: 25 }] })[0]).toBe(12)
  })
})
