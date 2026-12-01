import 'server-only'

import { and, eq, isNull, sql } from 'drizzle-orm'
import { getDatabase } from '@/db/client'
import { userRecords } from '@/db/schema'
import type { BodyGoal, EffortRating, ExerciseEntry, SessionMove } from '@/types'
import type { CoachProfile } from '@/lib/coachPrompt'

export type { CoachProfile }

export interface CoachData {
  profile: CoachProfile | null
  /** Workout Sessions on or after the given date, oldest first. */
  sessions: ExerciseEntry[]
}

const GOALS: BodyGoal[] = ['lose', 'maintain', 'gain']
const EFFORTS: EffortRating[] = ['easy', 'right', 'hard']
const DATE = /^\d{4}-\d{2}-\d{2}$/

const positive = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined)

/** Age, weight and goal from a stored health-profile record (untyped jsonb); null when none is usable. */
export function coachProfileFrom(data: unknown): CoachProfile | null {
  const profile = (data as { profile?: Record<string, unknown> } | null)?.profile
  if (!profile || typeof profile !== 'object') return null
  const result: CoachProfile = {}
  const age = positive(profile.age)
  const weightKg = positive(profile.weightKg)
  if (age) result.age = age
  if (weightKg) result.weightKg = weightKg
  if (GOALS.includes(profile.goal as BodyGoal)) result.goal = profile.goal as BodyGoal
  return Object.keys(result).length ? result : null
}

/**
 * A stored Workout Session (untyped jsonb) as the plan checker reads it, or
 * null when it has no usable date. Only what planning needs is kept: no
 * free-text name and no calories.
 */
export function coachSessionFrom(id: string, data: unknown): ExerciseEntry | null {
  const d = (data ?? {}) as Record<string, unknown>
  if (typeof d.date !== 'string' || !DATE.test(d.date)) return null
  const moves: SessionMove[] = []
  if (Array.isArray(d.moves)) {
    for (const m of d.moves as Record<string, unknown>[]) {
      if (typeof m?.moveId !== 'string' || !positive(m.sets) || !positive(m.count)) continue
      moves.push({ moveId: m.moveId, sets: m.sets as number, count: m.count as number })
    }
  }
  return {
    id,
    date: d.date,
    activity: typeof d.activity === 'string' ? d.activity : 'other',
    name: '',
    minutes: positive(d.minutes) ?? 0,
    kcal: 0,
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : `${d.date}T00:00:00.000Z`,
    ...(moves.length ? { moves } : {}),
    ...(EFFORTS.includes(d.effort as EffortRating) ? { effort: d.effort as EffortRating } : {}),
  }
}

/**
 * What the server may read for the Coach (ADR-0003: the server holds the
 * signed-in user's data): the health profile's age, weight and goal, and the
 * Workout Sessions dated `since` or later. Nothing else is read.
 */
export async function readCoachData(ownerId: string, since: string): Promise<CoachData> {
  const db = getDatabase()
  const [profileRows, sessionRows] = await Promise.all([
    db
      .select({ data: userRecords.data })
      .from(userRecords)
      .where(and(eq(userRecords.ownerId, ownerId), eq(userRecords.kind, 'health-profile'), isNull(userRecords.deletedAt)))
      .limit(1),
    db
      .select({ id: userRecords.id, data: userRecords.data })
      .from(userRecords)
      .where(
        and(
          eq(userRecords.ownerId, ownerId),
          eq(userRecords.kind, 'workout-session'),
          isNull(userRecords.deletedAt),
          sql`${userRecords.data}->>'date' >= ${since}`,
        ),
      ),
  ])
  const sessions = sessionRows
    .map((row) => coachSessionFrom(row.id, row.data))
    .filter((s): s is ExerciseEntry => s !== null && s.date >= since)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  return { profile: coachProfileFrom(profileRows[0]?.data), sessions }
}
