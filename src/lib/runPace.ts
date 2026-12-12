import { daysBetween } from '@/lib/dates'
import type { ScheduleEntry, ScheduleEntryKind } from '@/lib/marathonSchedule'

/** The 5K or 10K time the user says they ran lately; every training pace comes from it. */
export interface RecentResult {
  distanceKm: 5 | 10
  seconds: number
}

export type PaceZone = 'easy' | 'tempo' | 'interval'
/** Fastest and slowest, in seconds per kilometre. */
export type PaceRange = [fast: number, slow: number]
export type RunLevel = 'beginner' | 'intermediate'

export const RUN_KIND: Record<ScheduleEntryKind, { name: string; thai: string }> = {
  easy: { name: 'Easy', thai: 'วิ่งเบา' },
  long: { name: 'Long Run', thai: 'วิ่งยาว' },
  tempo: { name: 'Tempo', thai: 'เร็วคงที่' },
  interval: { name: 'Interval', thai: 'เร็วสลับพัก' },
  // Plans made before tempo and interval days existed.
  fast: { name: 'Tempo', thai: 'เร็วคงที่' },
  race: { name: 'Race', thai: 'วันแข่ง' },
}

/** How hard each zone feels, for a user with no recent time. */
export const EFFORT: Record<PaceZone, string> = {
  easy: 'พูดเป็นประโยคได้',
  tempo: 'เหนื่อยแต่คุมได้ พูดได้ทีละไม่กี่คำ',
  interval: 'เหนื่อยมาก แทบพูดไม่ได้',
}

const TIME_LIMITS = { 5: [12 * 60, 60 * 60], 10: [25 * 60, 125 * 60] } as const

const plausible = (distanceKm: 5 | 10, seconds: number) =>
  seconds >= TIME_LIMITS[distanceKm][0] && seconds <= TIME_LIMITS[distanceKm][1]

/** The result typed as minutes and seconds, or null when it cannot be a real one. */
export function recentResultFrom(distanceKm: 5 | 10, minutes: number, seconds: number): RecentResult | null {
  if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || seconds < 0 || seconds > 59) return null
  const total = minutes * 60 + seconds
  return plausible(distanceKm, total) ? { distanceKm, seconds: total } : null
}

/** Riegel's estimate of the time over `km` from a result over another distance. */
export function predictSeconds(result: RecentResult, km: number): number {
  return result.seconds * (km / result.distanceKm) ** 1.06
}

export function paceZones(result: RecentResult): Record<PaceZone, PaceRange> {
  // Pace of the matching 5K.
  const pace = predictSeconds(result, 5) / 5
  return {
    easy: [pace * 1.25, pace * 1.4],
    tempo: [pace * 1.06, pace * 1.09],
    interval: [pace, pace + 5],
  }
}

const twoDigits = (n: number) => String(n).padStart(2, '0')

/** "6:22", or "1:02:33" from an hour up. */
export function formatRunTime(seconds: number): string {
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = twoDigits(total % 60)
  return h > 0 ? `${h}:${twoDigits(m)}:${s}` : `${m}:${s}`
}

export const formatPaceRange = ([fast, slow]: PaceRange) => `${formatRunTime(fast)}–${formatRunTime(slow)}`

export interface RunStep {
  part: 'warmup' | 'main' | 'cooldown'
  zone: PaceZone
  /** Distance of the step, the recoveries between repeats included. */
  km: number
  reps?: number
  repMeters?: number
  restSeconds?: number
}

const TEMPO_KM = { min: 1.5, max: { beginner: 3, intermediate: 8 } }
const INTERVALS = {
  beginner: { repMeters: 400, restSeconds: 90, restKm: 0.15, min: 4, max: 6 },
  intermediate: { repMeters: 800, restSeconds: 120, restKm: 0.3, min: 3, max: 6 },
}

const round1 = (km: number) => Math.round(km * 10) / 10

/** Warm up and cool down take what the main part leaves of the day; the warm up gets more. */
function around(totalKm: number, main: RunStep): RunStep[] {
  const rest = Math.max(0, totalKm - main.km)
  const warmup = round1(rest * 0.6)
  return [
    { part: 'warmup', zone: 'easy', km: warmup },
    main,
    { part: 'cooldown', zone: 'easy', km: round1(rest - warmup) },
  ]
}

/** How to run a scheduled day; empty for the race. */
export function sessionSteps(run: Pick<ScheduleEntry, 'kind' | 'distanceKm'>, level: RunLevel): RunStep[] {
  const { kind, distanceKm } = run
  if (kind === 'race') return []
  if (kind === 'easy' || kind === 'long') return [{ part: 'main', zone: 'easy', km: distanceKm }]
  if (kind === 'interval') {
    const { repMeters, restSeconds, restKm, min, max } = INTERVALS[level]
    const kmFor = (reps: number) => round1((reps * repMeters) / 1000 + (reps - 1) * restKm)
    let reps = min
    while (reps < max && kmFor(reps + 1) <= distanceKm - 2) reps++
    return around(distanceKm, { part: 'main', zone: 'interval', km: kmFor(reps), reps, repMeters, restSeconds })
  }
  const km = round1(Math.min(TEMPO_KM.max[level], Math.max(TEMPO_KM.min, distanceKm - 2.5)))
  return around(distanceKm, { part: 'main', zone: 'tempo', km })
}

const middle = ([fast, slow]: PaceRange) => (fast + slow) / 2

export function sessionSeconds(steps: RunStep[], zones: Record<PaceZone, PaceRange>): number {
  return Math.round(
    steps.reduce((total, step) => {
      if (step.reps && step.repMeters) {
        const running = ((step.reps * step.repMeters) / 1000) * middle(zones[step.zone])
        return total + running + (step.reps - 1) * (step.restSeconds ?? 0)
      }
      return total + step.km * middle(zones[step.zone])
    }, 0),
  )
}

const SUGGEST_DAYS = 90

/** The fastest 5K or 10K logged lately, to offer in the form. The user still confirms it. */
export function suggestedResult(
  sessions: { date: string; activity: string; distanceKm?: number; minutes: number }[],
  today: string,
): RecentResult | null {
  const found = sessions.flatMap((s): RecentResult[] => {
    const ago = daysBetween(s.date, today)
    const km = s.distanceKm ?? 0
    const distanceKm = km >= 5 && km <= 5.5 ? 5 : km >= 10 && km <= 10.5 ? 10 : null
    if (s.activity !== 'run' || ago < 0 || ago > SUGGEST_DAYS || distanceKm === null) return []
    const seconds = Math.round((s.minutes * 60 * distanceKm) / km)
    return plausible(distanceKm, seconds) ? [{ distanceKm, seconds }] : []
  })
  return found.sort((a, b) => predictSeconds(a, 5) - predictSeconds(b, 5))[0] ?? null
}
