import { describe, expect, it } from 'vitest'

import {
  formatPaceRange, formatRunTime, paceZones, predictSeconds, recentResultFrom,
  sessionSeconds, sessionSteps, suggestedResult,
} from './runPace'

const thirty = { distanceKm: 5, seconds: 1800 } as const

describe('paces from a recent result', () => {
  it('gives each kind its range from the 5K pace', () => {
    const zones = paceZones(thirty)
    expect(formatPaceRange(zones.easy)).toBe('7:30–8:24')
    expect(formatPaceRange(zones.tempo)).toBe('6:22–6:32')
    expect(formatPaceRange(zones.interval)).toBe('6:00–6:05')
  })

  it('turns a 10K time into the same paces as the matching 5K', () => {
    const ten = { distanceKm: 10, seconds: Math.round(predictSeconds(thirty, 10)) } as const
    expect(formatPaceRange(paceZones(ten).easy)).toBe('7:30–8:24')
  })

  it('predicts longer races with the Riegel formula', () => {
    expect(formatRunTime(predictSeconds(thirty, 10))).toBe('1:02:33')
    expect(Math.round(predictSeconds(thirty, 21.0975) / 60)).toBe(138)
  })

  it('accepts only sensible times', () => {
    expect(recentResultFrom(5, 30, 0)).toEqual(thirty)
    expect(recentResultFrom(10, 62, 30)).toEqual({ distanceKm: 10, seconds: 3750 })
    for (const [km, m, s] of [[5, 11, 59], [5, 60, 1], [10, 24, 0], [10, 126, 0], [5, 30, 60], [5, 30.5, 0], [5, NaN, 0]]) {
      expect(recentResultFrom(km as 5 | 10, m, s)).toBeNull()
    }
  })

  it('suggests the fastest logged 5K or 10K of the last 90 days', () => {
    const run = (date: string, distanceKm: number, minutes: number) => ({ date, activity: 'run', distanceKm, minutes })
    const today = '2026-12-08'
    expect(suggestedResult([run('2026-12-01', 5, 31), run('2026-11-01', 5.5, 33)], today)).toEqual({ distanceKm: 5, seconds: 1800 })
    expect(suggestedResult([run('2026-01-01', 5, 25), run('2026-12-01', 3, 15)], today)).toBeNull()
    expect(suggestedResult([{ date: today, activity: 'walk', distanceKm: 5, minutes: 30 }], today)).toBeNull()
  })
})

const sum = (steps: { km: number }[]) => Math.round(steps.reduce((t, s) => t + s.km, 0) * 10) / 10

describe('how to run a day', () => {
  it('is one easy-pace step for easy and long runs', () => {
    expect(sessionSteps({ kind: 'long', distanceKm: 8 }, 'beginner')).toEqual([{ part: 'main', zone: 'easy', km: 8 }])
  })

  it('splits a tempo day into warm up, tempo and cool down adding up to the day', () => {
    const steps = sessionSteps({ kind: 'tempo', distanceKm: 6 }, 'intermediate')
    expect(steps.map((s) => [s.part, s.zone, s.km])).toEqual([['warmup', 'easy', 1.5], ['main', 'tempo', 3.5], ['cooldown', 'easy', 1]])
  })

  it('holds a beginner tempo to 3 km', () => {
    expect(sessionSteps({ kind: 'tempo', distanceKm: 10 }, 'beginner')[1].km).toBe(3)
  })

  it('treats the old fast day as a tempo day', () => {
    const old = sessionSteps({ kind: 'fast', distanceKm: 3 }, 'intermediate')
    expect(old).toEqual(sessionSteps({ kind: 'tempo', distanceKm: 3 }, 'intermediate'))
    expect(sum(old)).toBe(3)
  })

  it('gives intervals by level, more of them on a longer day', () => {
    const main = (distanceKm: number, level: 'beginner' | 'intermediate') =>
      sessionSteps({ kind: 'interval', distanceKm }, level)[1]
    expect(main(4, 'beginner')).toMatchObject({ reps: 4, repMeters: 400, restSeconds: 90 })
    expect(main(8, 'beginner')).toMatchObject({ reps: 6 })
    expect(main(5, 'intermediate')).toMatchObject({ reps: 3, repMeters: 800, restSeconds: 120 })
    expect(main(13, 'intermediate')).toMatchObject({ reps: 6 })
    expect(sum(sessionSteps({ kind: 'interval', distanceKm: 8 }, 'beginner'))).toBe(8)
  })

  it('has no steps for the race itself', () => {
    expect(sessionSteps({ kind: 'race', distanceKm: 10 }, 'beginner')).toEqual([])
  })

  it('estimates how long the day takes, rests included', () => {
    const zones = paceZones(thirty)
    // 8 km at the middle of 7:30–8:24 (477 s/km)
    expect(sessionSeconds(sessionSteps({ kind: 'easy', distanceKm: 8 }, 'beginner'), zones)).toBe(3816)
    const intervals = sessionSteps({ kind: 'interval', distanceKm: 4 }, 'beginner')
    const [warm, main, cool] = intervals
    const expected = (warm.km + cool.km) * 477 + 4 * 0.4 * 362.5 + 3 * 90
    expect(main.reps).toBe(4)
    expect(sessionSeconds(intervals, zones)).toBeCloseTo(expected, 0)
  })
})
