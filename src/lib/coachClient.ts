import type { WeeklyPlan, WeeklyPlanChoices } from '@/types'

/** Server route where the Coach drafts a Weekly Plan. */
export const COACH_ROUTE = '/api/workouts/coach-plan'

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

function isWeeklyPlan(value: unknown): value is WeeklyPlan {
  const w = value as WeeklyPlan | null
  return !!w && typeof w.id === 'string' && typeof w.startDate === 'string' && w.source === 'coach' && Array.isArray(w.days)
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
): Promise<WeeklyPlan> {
  let response: Response
  try {
    response = await fetch(COACH_ROUTE, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ choices, startDate }),
      signal,
    })
  } catch {
    throw new CoachError('failed', 'เชื่อมต่อ Coach ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรือใช้ตัวช่วยจัดชุดแทน')
  }
  const result = await response.json().catch(() => ({}))
  if (response.status === 401) throw new CoachError('signed-out', result.error || 'เข้าสู่ระบบเพื่อให้ Coach จัดแผน')
  if (response.status === 429) throw new CoachError('quota', result.error || 'ใช้ Coach ครบโควตาวันนี้แล้ว ใช้ตัวช่วยจัดชุดแทนได้')
  if (!response.ok || !isWeeklyPlan(result.weekly)) {
    throw new CoachError('failed', result.error || 'Coach จัดแผนไม่สำเร็จ ลองใหม่ภายหลัง หรือใช้ตัวช่วยจัดชุดแทน')
  }
  return result.weekly
}
