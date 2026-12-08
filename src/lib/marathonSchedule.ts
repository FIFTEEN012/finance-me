import { addDays, daysBetween } from '@/lib/dates'

export type RaceDistance = '10k' | 'half' | 'full'

export const RACE_KM: Record<RaceDistance, number> = { '10k': 10, half: 21.0975, full: 42.195 }

/**
 * Every number the schedule rules use, in one place so they are easy to tune.
 * Distances are kilometres.
 */
export const SCHEDULE_RULES = {
  /** Longest long run the plan builds up to. */
  peakLongRunKm: {
    intermediate: { '10k': 12, half: 18, full: 32 },
    beginner: { '10k': 10, half: 16, full: 30 },
  },
  /** Every nth build week is an easier one. */
  easeEveryNthWeek: 4,
  /** An easier week's long run, as a share of the growth line. */
  easeFactor: 0.75,
  /** Runs this many days back (and before today) count as recent. */
  recentRunDays: 28,
  /** First week's long run when nothing is known about recent runs. */
  gentleStartKm: 5,
  /** Fewest whole weeks from today to Race Day that a distance is sensibly trained for. */
  minWeeks: { '10k': 6, half: 10, full: 16 },
  /** The long run never grows faster than this per build week, even when time is short. */
  maxGrowthKmPerWeek: 2.5,
  /** Beginners get no tempo or interval days before this week. */
  beginnerQualityFromWeek: 4,
  /** Shortest tempo or interval day, warm up and cool down included. */
  qualityMinKm: { beginner: 4, intermediate: 5 },
  /** Easy, tempo and interval runs, as a share of the week's long run, with limits. */
  easyShare: 0.4,
  easyMinKm: 3,
  easyMaxKm: 13,
  /**
   * Taper weeks counted back from the race week (which is the first number):
   * the share of a full week's distance that is still run.
   */
  taperShares: {
    '10k': [0.5],
    half: [0.5],
    full: [0.5, 0.7],
  },
} as const

export interface ScheduleInput {
  /** YYYY-MM-DD */
  raceDay: string
  distance: RaceDistance
  level: 'beginner' | 'intermediate'
  /** Days the user will run, 0 = Sunday … 6 = Saturday; 3 to 5 of them. */
  runWeekdays: number[]
  /** YYYY-MM-DD */
  today: string
  /** Runs the user has logged; the longest of the last few weeks sets where the plan starts. */
  recentRuns?: { date: string; distanceKm: number }[]
}

export type ScheduleEntryKind = 'easy' | 'long' | 'tempo' | 'interval' | 'fast' | 'race'

export interface ScheduleEntry {
  date: string
  kind: ScheduleEntryKind
  distanceKm: number
}

export interface ScheduleWeek {
  entries: ScheduleEntry[]
}

export interface Shortage {
  weeksAvailable: number
  weeksNeeded: number
  /** The largest smaller distance that does fit, or null when none does. */
  suggestedDistance: RaceDistance | null
}

export interface MarathonSchedule {
  weeks: ScheduleWeek[]
  /** 2 once the plan has tempo and interval days; absent on older plans. */
  version?: 2
  /** Set when there is less time than the distance needs; the plan is still built. */
  shortage: Shortage | null
}

const SMALLER_FIRST: RaceDistance[] = ['full', 'half', '10k']

function findShortage(distance: RaceDistance, weeksAvailable: number): Shortage | null {
  const weeksNeeded = SCHEDULE_RULES.minWeeks[distance]
  if (weeksAvailable >= weeksNeeded) return null
  const smaller = SMALLER_FIRST.slice(SMALLER_FIRST.indexOf(distance) + 1)
  const suggestedDistance = smaller.find((d) => SCHEDULE_RULES.minWeeks[d] <= weeksAvailable) ?? null
  return { weeksAvailable, weeksNeeded, suggestedDistance }
}

/** Position of a weekday in a week that starts on Monday (Monday 0 … Sunday 6). */
function mondayIndex(weekday: number): number {
  return (weekday + 6) % 7
}

function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

/** Round to the nearest half kilometre. */
const roundKm = (km: number) => Math.round(km * 2) / 2

/** Whether build week `i` (0-based) of `buildWeeks` is an easier one; the last build week never is. */
const isEaseWeek = (i: number, buildWeeks: number) =>
  i !== buildWeeks - 1 && (i + 1) % SCHEDULE_RULES.easeEveryNthWeek === 0

/** How many growth steps lie between the first and the last build week. */
function growthSteps(buildWeeks: number): number {
  let easy = 0
  for (let j = 0; j < buildWeeks; j++) if (isEaseWeek(j, buildWeeks)) easy++
  return Math.max(0, buildWeeks - easy - 1)
}

/**
 * Long run of build week `i` (0-based) of `buildWeeks`. Harder weeks grow in
 * even steps from `start` to `peak`; an easier week drops to a share of the
 * week before it, and growth then carries on from where it left off.
 */
function buildLongRunKm(i: number, buildWeeks: number, start: number, peak: number): number {
  let easeBefore = 0
  for (let j = 0; j < i; j++) if (isEaseWeek(j, buildWeeks)) easeBefore++
  const steps = growthSteps(buildWeeks)
  const lineAt = (k: number) => (steps <= 0 ? peak : start + ((peak - start) * k) / steps)
  if (isEaseWeek(i, buildWeeks)) {
    return roundKm(lineAt(i - easeBefore - 1) * SCHEDULE_RULES.easeFactor)
  }
  return roundKm(lineAt(i - easeBefore))
}

function easyRunKm(longRunKm: number): number {
  const { easyShare, easyMinKm, easyMaxKm } = SCHEDULE_RULES
  return roundKm(Math.min(easyMaxKm, Math.max(easyMinKm, longRunKm * easyShare)))
}

/** Where the first long run starts: the longest recent run, or gentle when there is none. */
function startLongRunKm(input: ScheduleInput, peakKm: number): number {
  const recent = (input.recentRuns ?? [])
    .filter((r) => {
      const ago = daysBetween(r.date, input.today)
      return ago >= 0 && ago <= SCHEDULE_RULES.recentRunDays && r.distanceKm > 0
    })
    .map((r) => r.distanceKm)
  if (recent.length === 0) return Math.min(SCHEDULE_RULES.gentleStartKm, peakKm)
  return roundKm(Math.min(peakKm, Math.max(SCHEDULE_RULES.easyMinKm, ...recent)))
}

export function buildMarathonSchedule(input: ScheduleInput): MarathonSchedule {
  const { raceDay, today } = input
  const days = [...input.runWeekdays].sort((a, b) => mondayIndex(a) - mondayIndex(b))
  const firstMonday = addDays(today, -mondayIndex(weekdayOf(today)))
  const weekCount = Math.floor(daysBetween(firstMonday, raceDay) / 7) + 1
  const peakKm = SCHEDULE_RULES.peakLongRunKm[input.level][input.distance]
  const start = startLongRunKm(input, peakKm)
  const buildWeeksFor = (n: number) => Math.max(0, n - SCHEDULE_RULES.taperShares[input.distance].length)
  const peak = Math.min(
    peakKm,
    start + SCHEDULE_RULES.maxGrowthKmPerWeek * growthSteps(buildWeeksFor(weekCount)),
  )
  const taperShares = SCHEDULE_RULES.taperShares[input.distance]
  const buildWeeks = Math.max(0, weekCount - taperShares.length)

  const weeks: ScheduleWeek[] = []
  /** Tempo and interval days so far, so that they take turns. */
  let qualityDays = 0
  for (let w = 0; w < weekCount; w++) {
    const monday = addDays(firstMonday, w * 7)
    const weeksToRace = weekCount - 1 - w // 0 = the race week
    const isRaceWeek = weeksToRace === 0
    const taperShare = taperShares[weeksToRace] as number | undefined
    const longRunKm =
      taperShare === undefined
        ? buildLongRunKm(w, buildWeeks, start, peak)
        : roundKm(peak * taperShare)

    const dates = days
      .map((d) => addDays(monday, mondayIndex(d)))
      .filter((date) => date >= today && date < raceDay)
    const entries: ScheduleEntry[] = dates.map((date, i) => {
      const isLong = i === dates.length - 1 && !isRaceWeek
      const isQuality =
        i === 0 &&
        !isLong &&
        taperShare === undefined &&
        (input.level === 'intermediate' || w + 1 >= SCHEDULE_RULES.beginnerQualityFromWeek)
      if (isQuality) {
        const kind = qualityDays++ % 2 === 0 ? 'tempo' : 'interval'
        return { date, kind, distanceKm: Math.max(SCHEDULE_RULES.qualityMinKm[input.level], easyRunKm(longRunKm)) }
      }
      return { date, kind: isLong ? 'long' : 'easy', distanceKm: isLong ? longRunKm : easyRunKm(longRunKm) }
    })
    if (isRaceWeek) entries.push({ date: raceDay, kind: 'race', distanceKm: RACE_KM[input.distance] })
    weeks.push({ entries })
  }
  const weeksAvailable = Math.max(0, Math.floor(daysBetween(today, raceDay) / 7))
  return { weeks, version: 2, shortage: findShortage(input.distance, weeksAvailable) }
}
