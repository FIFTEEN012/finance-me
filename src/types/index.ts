export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER'

// investment_buy/investment_sell are kept only so old transactions still load and
// sync; nothing creates them now (the investment feature was removed, #41).
export type TransferKind = 'investment_buy' | 'investment_sell' | 'internal_transfer'

export interface Category {
  id: string
  name: string
  type: TransactionType
  icon: string
  color: string
  isDefault: boolean
  /** Expense only. Absent = not set yet; use isFoodCategory() to read. */
  isFood?: boolean
}

export interface Transaction {
  id: string
  categoryId: string
  type: TransactionType
  amount: number
  description: string
  note?: string
  tags?: string[]
  transferKind?: TransferKind
  date: string
  createdAt: string
}

export interface Budget {
  id: string
  categoryId: string
  amount: number
  month: number
  year: number
  allowRollover?: boolean
}

export type NetWorthItemType = 'ASSET' | 'LIABILITY'

export interface NetWorthItem {
  id: string
  name: string
  type: NetWorthItemType
  amount: number        // มูลค่าปัจจุบัน (asset) หรือยอดค้างชำระ (liability)
  category: string      // เช่น savings, investment, property, loan, credit
  icon: string
  color: string
  note?: string
  updatedAt: string
  createdAt: string
}

export interface Goal {
  id: string
  name: string
  targetAmount: number
  savedAmount: number
  targetDate: string   // ISO date
  description?: string
  icon: string
  color: string
  createdAt: string
  milestonesCelebrated?: number[]  // percentages already celebrated e.g. [25, 50]
}

export interface NetWorthSnapshot {
  date: string          // YYYY-MM-DD
  totalAssets: number
  totalLiabilities: number
  netWorth: number
}

export type {
  DebtType,
  DebtCategory,
  DebtPayment,
  DebtItem,
} from './debt'

export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly'

export interface RecurringTransaction {
  id: string
  categoryId: string
  type: 'INCOME' | 'EXPENSE'
  amount: number
  description: string
  note?: string
  frequency: RecurringFrequency
  startDate: string  // YYYY-MM-DD — วันแรกที่บันทึก และเป็นตัวกำหนดรอบถัดไป
  lastGeneratedDate?: string // YYYY-MM-DD ของรอบล่าสุดที่บันทึกแล้ว
  isActive: boolean
  createdAt: string
}

/** The last confirmed price, category and Supply tracking of one product name (id = productKey). */
export interface RememberedItem {
  id: string
  name: string
  unitPrice: number
  categoryId: string
  trackSupply: boolean
  updatedAt: string
}

export interface SupplyItem {
  id: string
  name: string
  startDate: string     // YYYY-MM-DD — วันที่ซื้อหรือเริ่มใช้
  finishedDate?: string // YYYY-MM-DD — วันที่ใช้หมด
  price?: number
  quantity?: number     // ปริมาณต่อชิ้น เช่น 200
  unit?: string         // หน่วยของ quantity เช่น ml
  note?: string
  /** Absent on items saved before shapes existed; guess it from the name. */
  shape?: SupplyShape
  /** The user's own guess at how many days it lasts, used until the Product has history. */
  expectedDays?: number
  /** Id of the Supply Expense (expense Transaction) this Supply was bought with, if any. */
  supplyExpenseId?: string
  createdAt: string
}

/** The physical form a Supply is drawn as (GLOSSARY: Supply Shape). */
export type SupplyShape = 'bottle' | 'tube' | 'bag' | 'box' | 'roll' | 'can' | 'sachet'

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface FoodEntry {
  id: string
  date: string      // YYYY-MM-DD
  meal: MealType
  name: string
  kcal: number
  // Grams; optional, absent on entries saved before macros existed.
  proteinG?: number
  carbsG?: number
  fatG?: number
  /** Id of the Food Expense (expense Transaction) this entry was bought with, if any. */
  foodExpenseId?: string
  /** The Dish ticked as eaten in the Daily Plan, if this entry came from it. */
  dishId?: string
  createdAt: string
}

export interface WaterEntry {
  id: string
  date: string      // YYYY-MM-DD
  ml: number
  createdAt: string
}

export interface ExerciseEntry {
  id: string
  date: string      // YYYY-MM-DD
  activity: string  // key from EXERCISES, or 'other'
  name: string      // shown label, free text for 'other'
  minutes: number
  kcal: number      // estimated or typed calories burned
  createdAt: string
  /** Moves done in this Workout Session; absent for a quick log such as "run 30 min". */
  moves?: SessionMove[]
  /** Format of the Workout Plan this session was done from; absent for a quick log or an older session. */
  planFormat?: PlanFormat
  /** How hard the session felt; optional, absent when skipped or on an older session. */
  effort?: EffortRating
  /** Distance in kilometres, for a run; absent on a quick log or an older session. Never feeds kcal (ADR-0002). */
  distanceKm?: number
}

/** Effort Rating (ความหนัก): how hard a finished Workout Session felt. */
export type EffortRating = 'easy' | 'right' | 'hard'

/** One Move as done in a Workout Session. */
export interface SessionMove {
  moveId: string    // Move.id from @/lib/moves
  sets: number      // sets completed
  count: number     // reps or seconds per set, read with the Move's countMode
  /** Rest after each set as the plan had it; absent on sessions logged before it was kept. */
  restSeconds?: number
}

/** One Move in a Workout Plan, with the sets, reps/seconds and rest intended. */
export interface PlanMove {
  moveId: string
  sets: number
  count: number
  restSeconds: number
  /**
   * Set when the Coach changed this Move's sets or reps/seconds from an
   * Effort Rating: the values it changed from, which the plan editor can put
   * back. Absent on every other Move and on plans made before it existed.
   */
  previous?: { sets: number; count: number }
}

/**
 * How a Workout Plan's main Moves are done: 'straight' does each Move's sets
 * back to back; 'circuit' does every main Move once per round, set n of each
 * Move in round n. Warm-up and cool-down Moves are done once, outside the rounds.
 */
export type PlanFormat = 'straight' | 'circuit'

/** The Moves intended for a session; finishing it logs a Workout Session of `activity`. */
export interface WorkoutPlan {
  activity: string  // Session Type key from EXERCISES; sets the MET for kcal
  moves: PlanMove[]
  /** Absent on plans saved before formats existed: read as 'straight'. */
  format?: PlanFormat
  /** Set when the plan is a day of a Weekly Plan: finishing it marks that day done. */
  weeklyDay?: WeeklyDayRef
}

/** Which day of which Weekly Plan a Workout Plan belongs to. */
export interface WeeklyDayRef {
  weeklyPlanId: string
  date: string      // YYYY-MM-DD
  /** True when the Coach drafted the Weekly Plan: the plan editor then shows the medical notice (ADR-0004). */
  byCoach?: true
}

/** What the user chose when planning a week. */
export interface WeeklyPlanChoices {
  /** Days of the week to train, 0 = Sunday … 6 = Saturday (2–6 of them). */
  weekdays: number[]
  /** Minutes per session; no day's plan takes longer. */
  minutes: number
  equipment: 'bodyweight' | 'dumbbell'
  level: 'beginner' | 'intermediate'
  goal: BodyGoal | 'stretch'
}

/** One training day of a Weekly Plan. */
export interface WeeklyPlanDay {
  date: string      // YYYY-MM-DD
  /** Body part the day trains; absent when the plan does not follow one (stretching, or a Coach plan). */
  focus?: 'full' | 'upper' | 'lower' | 'core' | 'cardio'
  plan: WorkoutPlan
  /** The Workout Session that did this day; absent = not done yet. */
  sessionId?: string
}

/**
 * The Workout Plans for the 7 days from `startDate`, one per training day
 * (GLOSSARY: Weekly Plan). At most one per user.
 */
export interface WeeklyPlan {
  id: string
  startDate: string // YYYY-MM-DD, the first of its 7 days
  choices: WeeklyPlanChoices
  /** Who drafted it: the rule-based builder, or the Coach (#47). */
  source: 'builder' | 'coach'
  days: WeeklyPlanDay[]
  createdAt: string
}

export type Sex = 'male' | 'female'
export type DailyActivity = 'sedentary' | 'light' | 'active' | 'very_active'
export type BodyGoal = 'lose' | 'maintain' | 'gain'

/** The only health-profile facts the Coach may see (spec #39 story 26). */
export interface CoachProfile {
  age?: number
  weightKg?: number
  goal?: BodyGoal
}

export interface HealthProfile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activity: DailyActivity
  goal: BodyGoal
  updatedAt: string
}

/** Monthly lump-sum expense record per category — for tracking variable monthly spending */
export interface MonthlyExpenseLog {
  id: string
  categoryId: string
  year: number
  month: number   // 1-12
  amount: number
  note?: string
  createdAt: string
}

export type BillSplitMode = 'equal' | 'custom' | 'percentage'

export interface BillParticipant {
  id: string
  name: string
  share: number   // จำนวนเงินที่ต้องจ่าย (THB หรือสกุลที่เลือก)
  paid: boolean   // จ่ายคืนแล้วหรือยัง
}

export interface BillSplit {
  id: string
  title: string
  totalAmount: number
  currency: string
  date: string           // YYYY-MM-DD
  paidBy: string         // ชื่อคนที่จ่ายบิล (ถ้าจ่ายเองใช้ "ฉัน")
  splitMode: BillSplitMode
  participants: BillParticipant[]
  note?: string
  createdAt: string
}

export type BankAccountType =
  | 'savings'        // บัญชีออมทรัพย์
  | 'current'        // บัญชีกระแสรายวัน
  | 'fixed_deposit'  // บัญชีฝากประจำ
  | 'e_wallet'       // กระเป๋าเงินอิเล็กทรอนิกส์
  | 'credit_card'    // บัตรเครดิต (ยอดเงินใช้ได้)
  | 'other'

export interface BankAccount {
  id: string
  bankName: string           // 'SCB' | 'KBank' | 'BBL' | ...
  accountName: string        // ชื่อบัญชี/ชื่อเล่น เช่น "บัญชีหลัก"
  accountNumberLast4?: string // 4 ตัวท้าย เช่น "1234"
  type: BankAccountType
  balance: number
  currency: string           // 'THB' | 'USD' | ...
  color: string
  emoji: string              // bank emoji / logo
  note?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type SubscriptionBillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly'
export type SubscriptionCategory =
  | 'entertainment'
  | 'productivity'
  | 'cloud'
  | 'health'
  | 'gaming'
  | 'news'
  | 'food'
  | 'transport'
  | 'other'

export interface Subscription {
  id: string
  name: string
  emoji: string                         // e.g. "🎬"
  amount: number
  currency: string                      // 'THB' | 'USD' | ...
  billingCycle: SubscriptionBillingCycle
  nextBillingDate: string               // YYYY-MM-DD
  category: SubscriptionCategory
  color: string
  active: boolean
  note?: string
  website?: string
  createdAt: string
}


export type DishTag = 'pork' | 'beef' | 'chicken' | 'seafood' | 'egg' | 'dairy' | 'nut' | 'gluten'
export type DishSource = 'bought' | 'home'
export type MainMeal = Exclude<MealType, 'snack'>

export interface DailyPlanSettings {
  /** Dishes carrying any of these are never suggested. */
  avoid: DishTag[]
  preference: Record<MainMeal, DishSource | 'any'>
}

/** The Dishes picked for 7 days, by id. */
export interface WeekMenu {
  startDate: string // YYYY-MM-DD
  source: 'ai' | 'rules'
  days: { date: string; meals: Partial<Record<MealType, string>> }[]
  createdAt: string
}

/** Dish (เมนู): one food in the library or added by the user, with its energy and macros. */
export interface Dish {
  id: string
  name: string
  /** Meals it suits. */
  meals: MealType[]
  source: DishSource
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  tags: DishTag[]
  /** What goes in one serving; library dishes only. */
  ingredients?: { name: string; grams: number; icon: string }[]
}
