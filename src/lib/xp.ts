/** XP and Level (GLOSSARY). XP is worked out from the records each time and is never spent. */

const XP_PER_TRANSACTION = 15
const XP_PER_FINISHED_GOAL = 100
const XP_PER_HEALTH_RECORD = 5
/** Health and Supply records counted per record date, all kinds together. */
const HEALTH_RECORDS_COUNTED_PER_DATE = 4
const XP_PER_LEVEL = 200

type Goal = { targetAmount: number; savedAmount: number }
type Dated = { date: string }

export interface XpRecords {
  transactions: readonly unknown[]
  goals: readonly Goal[]
  food: readonly Dated[]
  water: readonly Dated[]
  /** Workout Sessions. */
  exercise: readonly Dated[]
  supplies: readonly { startDate: string }[]
}

export function isGoalFinished(goal: Goal) {
  return goal.targetAmount > 0 && goal.savedAmount >= goal.targetAmount
}

export function calculateXp({ transactions, goals, food, water, exercise, supplies }: XpRecords) {
  const dates = [...food, ...water, ...exercise].map((r) => r.date).concat(supplies.map((s) => s.startDate))
  const perDate = new Map<string, number>()
  for (const date of dates) perDate.set(date, (perDate.get(date) ?? 0) + 1)
  let counted = 0
  for (const n of perDate.values()) counted += Math.min(n, HEALTH_RECORDS_COUNTED_PER_DATE)

  return (
    transactions.length * XP_PER_TRANSACTION +
    goals.filter(isGoalFinished).length * XP_PER_FINISHED_GOAL +
    counted * XP_PER_HEALTH_RECORD
  )
}

/** The rank name shown beside the Level. */
export function levelTitle(level: number) {
  if (level >= 25) return 'ผู้พิทักษ์คลังสมบัติ'
  if (level >= 18) return 'หัวหน้าภารกิจการเงิน'
  if (level >= 12) return 'นักวางแผนตัวจริง'
  if (level >= 6) return 'นักออมระดับฝึกหัด'
  return 'ผู้เริ่มต้นเส้นทางการเงิน'
}

export function levelFor(xp: number) {
  return Math.max(1, Math.floor(xp / XP_PER_LEVEL))
}
