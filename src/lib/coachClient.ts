import type { WeeklyPlan, WeeklyPlanChoices } from '@/types'
import { BUILDER_LABEL } from '@/lib/workoutBuilder'

/** Server route where the Coach drafts a Weekly Plan. */
export const COACH_ROUTE = '/api/workouts/coach-plan'

/** Shown whenever the Coach could not make a plan, server and client alike. */
export const COACH_FAILED_MESSAGE = `โค้ชจัดแผนไม่สำเร็จ ลองใหม่ภายหลัง หรือใช้${BUILDER_LABEL}แทน`

/** Shown when the Coach's answer was unusable and the whole week came from the builder. */
export const COACH_FALLBACK_MESSAGE = `โค้ชจัดแผนให้ไม่ได้ครั้งนี้ จึงใช้${BUILDER_LABEL}จัดแผนสัปดาห์นี้แทน`

/** Why the Coach could not make a plan; each case leads the user to the builder. */
export type CoachFailure = 'signed-out' | 'quota' | 'failed'

export class CoachError extends Error {
  constructor(
    readonly reason: CoachFailure,
    message: string,
  ) {
    super(message)
    this.name = 'CoachError'
  }
}

/** The Coach's Weekly Plan; `fallback` when the Coach made no day and the builder made the whole week. */
export interface CoachResult {
  weekly: WeeklyPlan
  fallback: boolean
}

function isWeeklyPlan(value: unknown): value is WeeklyPlan {
  const w = value as WeeklyPlan | null
  return (
    !!w &&
    typeof w.id === 'string' &&
    typeof w.startDate === 'string' &&
    (w.source === 'coach' || w.source === 'builder') &&
    Array.isArray(w.days)
  )
}

/**
 * Asks the Coach for a Weekly Plan starting `startDate`. Throws a CoachError
 * with a Thai message: 'signed-out' (401), 'quota' (5 a day used), or
 * 'failed' (anything else, offline included).
 */
export async function requestCoachPlan(
  choices: WeeklyPlanChoices,
  startDate: string,
  signal?: AbortSignal,
): Promise<CoachResult> {
  let response: Response
  try {
    response = await fetch(COACH_ROUTE, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ choices, startDate }),
      signal,
    })
  } catch {
    throw new CoachError('failed', `เชื่อมต่อโค้ชไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรือใช้${BUILDER_LABEL}แทน`)
  }
  const result = await response.json().catch(() => ({}))
  if (response.status === 401) throw new CoachError('signed-out', result.error || 'เข้าสู่ระบบเพื่อให้โค้ชจัดแผน')
  if (response.status === 429) throw new CoachError('quota', result.error || `ใช้โค้ชครบโควตาวันนี้แล้ว ใช้${BUILDER_LABEL}แทนได้`)
  if (!response.ok || !isWeeklyPlan(result.weekly)) {
    throw new CoachError('failed', result.error || COACH_FAILED_MESSAGE)
  }
  return { weekly: result.weekly, fallback: result.fallback === true || result.weekly.source === 'builder' }
}
