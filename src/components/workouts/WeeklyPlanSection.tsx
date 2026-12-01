'use client'

import { useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, ClipboardList, Loader2, LogIn, RefreshCw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { AuthModal } from '@/components/auth/AuthModal'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Choice } from '@/components/workouts/WorkoutBuilder'
import { MOVE_LEVELS, TRAINING_FOCUSES, getMove, groupLabel, type MoveGroup, type MoveLevel } from '@/lib/moves'
import { CoachError, requestCoachPlan, type CoachFailure } from '@/lib/coachClient'
import { getAppSyncEngine } from '@/lib/sync/appEngine'
import { todayKey } from '@/lib/recurring'
import { addDays } from '@/lib/supplies'
import { BUILDER_EQUIPMENT, PLAN_GOALS, PLAN_LENGTHS, profileGoal, type BuilderEquipment, type PlanGoal } from '@/lib/workoutBuilder'
import { planMinutes } from '@/lib/workoutPlan'
import {
  MAX_TRAINING_DAYS,
  MIN_TRAINING_DAYS,
  makeWeeklyPlan,
  weekView,
  weekdayOf,
  type WeekViewDay,
} from '@/lib/weeklyPlan'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/useAuthStore'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useWorkoutPlanStore } from '@/store/useWorkoutPlanStore'
import type { WeeklyPlanChoices, WeeklyPlanDay } from '@/types'

/** Monday first, as the rest of the app shows a week. Values are Date#getDay. */
const WEEKDAYS = [
  { value: 1, label: 'จ' },
  { value: 2, label: 'อ' },
  { value: 3, label: 'พ' },
  { value: 4, label: 'พฤ' },
  { value: 5, label: 'ศ' },
  { value: 6, label: 'ส' },
  { value: 0, label: 'อา' },
]
const WEEKDAY_LABEL = Object.fromEntries(WEEKDAYS.map((d) => [d.value, d.label])) as Record<number, string>
const FOCUS_LABEL = Object.fromEntries(TRAINING_FOCUSES.map((f) => [f.value, f.label])) as Record<string, string>
const LENGTH_OPTIONS = PLAN_LENGTHS.map((n) => ({ value: n as number, label: `${n} นาที` }))
/** How far back the Workout Sessions the plan looks at go. */
const RECENT_DAYS = 28

const dayNumber = (date: string) => Number(date.slice(8, 10))

/** The body parts a day's main Moves train, e.g. "ขา/ก้น · แกนกลาง"; "ยืดเหยียด" when it only stretches. */
function partsLabel(day: WeeklyPlanDay): string {
  const groups: MoveGroup[] = []
  for (const m of day.plan.moves) {
    const group = getMove(m.moveId)?.group
    if (group && group !== 'stretch' && !groups.includes(group)) groups.push(group)
  }
  return groups.length ? groups.slice(0, 3).map(groupLabel).join(' · ') : 'ยืดเหยียด'
}

function dayTitle(day: WeeklyPlanDay): string {
  const focus = day.focus ? FOCUS_LABEL[day.focus] : partsLabel(day)
  return `${focus} · ประมาณ ${planMinutes(day.plan)} นาที`
}

/** Who makes the Weekly Plan: the Coach (AI, signed in only) or the rule-based builder. */
type PlanMethod = 'coach' | 'builder'

/** Waits for the latest local changes to reach the server so the Coach sees them; gives up quietly after a few seconds. */
async function syncBeforeCoach() {
  try {
    await Promise.race([getAppSyncEngine().sync(), new Promise((resolve) => setTimeout(resolve, 4000))])
  } catch {
    // The Coach still works from what the server already has.
  }
}

function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div role="group" aria-label="วันที่จะออกกำลังกาย" className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 w-full text-xs font-bold text-slate-500 sm:w-auto dark:text-slate-400">
        วันที่ฝึก ({MIN_TRAINING_DAYS}–{MAX_TRAINING_DAYS} วัน)
      </span>
      {WEEKDAYS.map((d) => {
        const active = value.includes(d.value)
        return (
          <button
            key={d.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? value.filter((v) => v !== d.value) : [...value, d.value])}
            className={cn(
              'h-9 min-w-9 rounded-full border-2 px-2 text-xs font-bold transition-colors',
              active
                ? 'border-emerald-500 bg-emerald-500 text-white dark:border-emerald-500 dark:bg-emerald-600'
                : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-500/50',
            )}
          >
            {d.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * The form for planning a week; calls `onPlan` with the choices and who
 * should make the plan. Signed in, the Coach is offered first; signed out,
 * the builder, with a way to sign in for the Coach.
 */
function WeeklyPlanForm({
  onPlan,
  onCancel,
  signedIn,
  busy,
  onSignIn,
}: {
  onPlan: (c: WeeklyPlanChoices, method: PlanMethod) => void
  onCancel?: () => void
  signedIn: boolean
  busy: boolean
  onSignIn: () => void
}) {
  const method = useRef<PlanMethod>('builder')
  const profile = useNutritionStore((s) => s.profile)
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5])
  const [minutes, setMinutes] = useState<number>(30)
  const [equipment, setEquipment] = useState<BuilderEquipment>('bodyweight')
  const [level, setLevel] = useState<MoveLevel>('beginner')
  const [pickedGoal, setGoal] = useState<PlanGoal | null>(null)
  const goal = pickedGoal ?? profileGoal(profile)
  const daysOk = weekdays.length >= MIN_TRAINING_DAYS && weekdays.length <= MAX_TRAINING_DAYS

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (goal && daysOk && !busy) {
          onPlan({ weekdays: [...weekdays].sort((a, b) => a - b), minutes, equipment, level, goal }, method.current)
        }
      }}
    >
      <WeekdayPicker value={weekdays} onChange={setWeekdays} />
      {!daysOk && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          เลือก {MIN_TRAINING_DAYS}–{MAX_TRAINING_DAYS} วันต่อสัปดาห์
        </p>
      )}
      <Choice label="เวลาต่อครั้ง" options={LENGTH_OPTIONS} value={minutes} onChange={setMinutes} />
      <Choice label="อุปกรณ์" options={BUILDER_EQUIPMENT} value={equipment} onChange={setEquipment} />
      <Choice label="ระดับ" options={MOVE_LEVELS} value={level} onChange={setLevel} />
      <Choice label="เป้าหมาย" options={PLAN_GOALS} value={goal} onChange={setGoal} />
      {!profile && (
        <p className="text-xs text-slate-500 dark:text-slate-400">ยังไม่มีโปรไฟล์สุขภาพ เลือกเป้าหมายเองได้เลย</p>
      )}
      {!signedIn && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-sky-200 bg-sky-50 p-3 dark:border-sky-500/30 dark:bg-sky-500/10">
          <Sparkles className="h-4 w-4 flex-shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
          <p className="min-w-0 flex-1 text-xs text-sky-800 dark:text-sky-300">
            เข้าสู่ระบบเพื่อให้ Coach (AI) จัดแผนจากสิ่งที่คุณทำ 4 สัปดาห์ล่าสุด หรือจัดด้วยตัวช่วยจัดชุดได้เลย
          </p>
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={onSignIn}>
            <LogIn className="h-3.5 w-3.5" aria-hidden /> เข้าสู่ระบบ
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {signedIn && (
          <Button
            type="submit"
            className="gap-1.5"
            disabled={!goal || !daysOk || busy}
            onClick={() => (method.current = 'coach')}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
            {busy ? 'Coach กำลังจัดแผน…' : 'ให้ Coach จัดแผน'}
          </Button>
        )}
        <Button
          type="submit"
          variant={signedIn ? 'outline' : 'default'}
          className="gap-1.5"
          disabled={!goal || !daysOk || busy}
          onClick={() => (method.current = 'builder')}
        >
          <CalendarDays className="h-4 w-4" aria-hidden /> {signedIn ? 'จัดด้วยตัวช่วย' : 'จัดแผน'}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            ยกเลิก
          </Button>
        )}
      </div>
    </form>
  )
}

function DayCell({ cell, onOpen }: { cell: WeekViewDay; onOpen: (date: string) => void }) {
  const label = WEEKDAY_LABEL[weekdayOf(cell.date)]
  const statusText = cell.status === 'done' ? 'ทำแล้ว' : cell.status === 'todo' ? 'ยังไม่ได้ทำ' : 'วันพัก'
  const body = (
    <>
      <span className="text-[11px] font-bold">{label}</span>
      <span className="num text-sm font-black tabular-nums">{dayNumber(cell.date)}</span>
      <span className="flex h-5 items-center justify-center" aria-hidden>
        {cell.status === 'done' ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
        ) : cell.status === 'todo' ? (
          <span className="h-3 w-3 rounded-full border-2 border-emerald-500" />
        ) : (
          <span className="text-xs text-slate-400">–</span>
        )}
      </span>
    </>
  )
  const base = cn(
    'flex min-w-0 flex-col items-center gap-0.5 rounded-2xl border-2 px-0.5 py-2',
    cell.isToday
      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
  )
  if (cell.status === 'rest') {
    return (
      <li className={cn(base, 'opacity-70')} aria-current={cell.isToday ? 'date' : undefined} aria-label={`${label} ${dayNumber(cell.date)} ${statusText}`}>
        {body}
      </li>
    )
  }
  return (
    <li aria-current={cell.isToday ? 'date' : undefined} className="min-w-0">
      <button
        type="button"
        onClick={() => onOpen(cell.date)}
        aria-label={`${label} ${dayNumber(cell.date)} ${statusText} เปิดแผนในตัวแก้ไข`}
        className={cn(
          base,
          'w-full shadow-[0_3px_0_0_#e5e5e5] transition-transform active:translate-y-0.5 active:shadow-none dark:shadow-[0_3px_0_0_#0f172a]',
          'focus-visible:outline-2 focus-visible:outline-emerald-500',
          !cell.isToday && 'hover:border-emerald-300 dark:hover:border-emerald-500/50',
        )}
      >
        {body}
      </button>
    </li>
  )
}

/**
 * The Weekly Plan on the exercise page: plan a week with the builder, see the
 * 7 days with today highlighted and each training day done or not, and open a
 * day's Workout Plan in the plan editor.
 */
export function WeeklyPlanSection() {
  const weekly = useWorkoutPlanStore((s) => s.weekly)
  const setWeeklyPlan = useWorkoutPlanStore((s) => s.setWeeklyPlan)
  const openWeeklyDay = useWorkoutPlanStore((s) => s.openWeeklyDay)
  const exercise = useNutritionStore((s) => s.exercise)
  const signedIn = useAuthStore((s) => s.user !== null)
  const [planning, setPlanning] = useState(false)
  const [pending, setPending] = useState<{ choices: WeeklyPlanChoices; method: PlanMethod } | null>(null)
  const [coaching, setCoaching] = useState(false)
  const [coachFailure, setCoachFailure] = useState<{ reason: CoachFailure; message: string; choices: WeeklyPlanChoices } | null>(null)
  const [authOpen, setAuthOpen] = useState(false)

  const today = todayKey()
  const view = useMemo(() => (weekly ? weekView(weekly, today) : null), [weekly, today])
  const current = view !== null && !view.over

  const planWithBuilder = (choices: WeeklyPlanChoices) => {
    const since = addDays(today, -RECENT_DAYS)
    const recent = exercise.filter((e) => e.date >= since)
    setWeeklyPlan(makeWeeklyPlan(choices, recent, today))
    setPlanning(false)
    setCoachFailure(null)
    toast.success(current ? 'จัดแผนสัปดาห์ใหม่แทนแผนเดิมแล้ว' : 'จัดแผนสัปดาห์นี้แล้ว')
  }

  const planWithCoach = async (choices: WeeklyPlanChoices) => {
    setCoaching(true)
    setCoachFailure(null)
    try {
      await syncBeforeCoach()
      setWeeklyPlan(await requestCoachPlan(choices, today))
      setPlanning(false)
      toast.success('Coach จัดแผนแล้ว เปิดแต่ละวันในตัวแก้ไขเพื่อตรวจก่อนเริ่ม')
    } catch (error) {
      const reason = error instanceof CoachError ? error.reason : 'failed'
      const message = error instanceof CoachError ? error.message : 'Coach จัดแผนไม่สำเร็จ ลองใหม่ภายหลัง หรือใช้ตัวช่วยจัดชุดแทน'
      setCoachFailure({ reason, message, choices })
    } finally {
      setCoaching(false)
    }
  }

  const plan = (choices: WeeklyPlanChoices, method: PlanMethod) => {
    setPending(null)
    if (method === 'coach') void planWithCoach(choices)
    else planWithBuilder(choices)
  }

  const open = (date: string) => {
    if (!openWeeklyDay(date)) return
    toast.success('เปิดแผนในตัวแก้ไขแล้ว ปรับได้ก่อนเริ่ม')
    document.getElementById('plan-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section
      aria-labelledby="weekly-plan-title"
      className="space-y-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-[0_4px_0_0_#d1fae5] dark:border-emerald-500/30 dark:bg-slate-900 dark:shadow-[0_4px_0_0_#022c22]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="weekly-plan-title" className="flex flex-wrap items-center gap-2 font-black text-slate-800 dark:text-slate-100">
            แผนรายสัปดาห์
            {weekly?.source === 'coach' && (
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300">
                <Sparkles className="h-3 w-3" aria-hidden /> จัดโดย Coach
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {weekly
              ? `${weekly.days.length} วัน · วันละไม่เกิน ${weekly.choices.minutes} นาที`
              : 'เลือกวันที่จะฝึก แล้วรับแผนออกกำลังกายของแต่ละวัน'}
          </p>
        </div>
        {current && !planning && (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPlanning(true)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> จัดแผนใหม่
          </Button>
        )}
      </div>

      {view && (
        <ol className="grid grid-cols-7 gap-1 sm:gap-2" aria-label="7 วันของแผน">
          {view.days.map((cell) => (
            <DayCell key={cell.date} cell={cell} onOpen={open} />
          ))}
        </ol>
      )}

      {view && !view.over && !planning && (
        view.today ? (
          <div className="space-y-2 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3 dark:bg-emerald-500/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-black text-emerald-800 dark:text-emerald-300">
                วันนี้: {dayTitle(view.today)}
              </p>
              {view.today.sessionId && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-bold text-white">
                  <Check className="h-3 w-3" aria-hidden /> ทำแล้ว
                </span>
              )}
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {view.today.plan.moves.map((m, i) => (
                <li
                  key={`${m.moveId}-${i}`}
                  className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-xs text-slate-700 dark:border-emerald-500/30 dark:bg-slate-900 dark:text-slate-200"
                >
                  {getMove(m.moveId)?.name ?? m.moveId}
                </li>
              ))}
            </ul>
            <Button size="sm" className="gap-1.5" onClick={() => open(view.today!.date)}>
              <ClipboardList className="h-4 w-4" aria-hidden /> {view.today.sessionId ? 'ทำอีกครั้ง' : 'เปิดแผนวันนี้'}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            วันนี้เป็นวันพัก แตะวันที่ยังไม่ได้ทำเพื่อเปิดแผน (วันที่พลาดไปยังทำย้อนหลังได้)
          </p>
        )
      )}

      {view?.over && !planning && (
        <div className="space-y-2 rounded-xl border-2 border-sky-300 bg-sky-50 p-3 dark:border-sky-500/40 dark:bg-sky-500/10">
          <p className="text-sm font-bold text-sky-800 dark:text-sky-300">ครบ 7 วันแล้ว มาจัดแผนสัปดาห์ใหม่กัน</p>
          <Button className="gap-1.5" onClick={() => setPlanning(true)}>
            <CalendarDays className="h-4 w-4" aria-hidden /> จัดแผนสัปดาห์นี้
          </Button>
        </div>
      )}

      {!weekly && !planning && (
        <Button className="gap-1.5" onClick={() => setPlanning(true)}>
          <CalendarDays className="h-4 w-4" aria-hidden /> จัดแผนสัปดาห์นี้
        </Button>
      )}

      {planning && (
        <WeeklyPlanForm
          signedIn={signedIn}
          busy={coaching}
          onSignIn={() => setAuthOpen(true)}
          onPlan={(choices, method) => (current ? setPending({ choices, method }) : plan(choices, method))}
          onCancel={() => {
            setPlanning(false)
            setCoachFailure(null)
          }}
        />
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {coaching ? 'Coach กำลังจัดแผนรายสัปดาห์' : ''}
      </p>

      {coachFailure && !coaching && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border-2 border-amber-300 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-500/10"
        >
          <p className="text-sm font-bold text-amber-800 dark:text-amber-300">{coachFailure.message}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1.5" onClick={() => planWithBuilder(coachFailure.choices)}>
              <CalendarDays className="h-4 w-4" aria-hidden /> ใช้ตัวช่วยจัดชุดแทน
            </Button>
            {coachFailure.reason === 'signed-out' && (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setAuthOpen(true)}>
                <LogIn className="h-4 w-4" aria-hidden /> เข้าสู่ระบบ
              </Button>
            )}
            {coachFailure.reason === 'failed' && (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void planWithCoach(coachFailure.choices)}>
                <RefreshCw className="h-4 w-4" aria-hidden /> ลองใหม่
              </Button>
            )}
          </div>
        </div>
      )}

      <AuthModal open={authOpen} onOpenChange={setAuthOpen} />

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="แทนแผนรายสัปดาห์เดิม?"
        description="แผนสัปดาห์นี้และวันที่ทำแล้วจะถูกแทนด้วยแผนใหม่ (บันทึกการออกกำลังกายยังอยู่ครบ)"
        confirmLabel="แทนแผนเดิม"
        onConfirm={() => pending && plan(pending.choices, pending.method)}
      />
    </section>
  )
}
