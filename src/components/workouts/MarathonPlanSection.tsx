'use client'

import { useState } from 'react'
import { Check, ChevronDown, Footprints, Plus, RefreshCw, Trash2, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { ExerciseForm } from '@/components/nutrition/ExerciseForm'
import { showUndoToast } from '@/components/quick-entry/quickEntryToast'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Choice } from '@/components/workouts/Choice'
import { PaceCard } from '@/components/workouts/PaceCard'
import { RunGuide } from '@/components/workouts/RunGuide'
import { WeekdayPicker } from '@/components/workouts/WeekdayPicker'
import { PRIMARY_FILL, PRIMARY_SOFT, tactileShadow } from '@/components/workouts/questTones'
import { addDays, daysBetween } from '@/lib/dates'
import { FALLBACK_WEIGHT_KG, formatPace } from '@/lib/fitness'
import {
  raceDayError,
  summarizeProgress,
  withDayStatus,
  type ProgressSummary,
  type ScheduleWeekProgress,
} from '@/lib/marathonProgress'
import { buildMarathonSchedule, type RaceDistance } from '@/lib/marathonSchedule'
import { todayKey } from '@/lib/recurring'
import { formatPaceRange, paceZones, RUN_KIND, sessionSteps, type RecentResult, type RunLevel } from '@/lib/runPace'
import { saveHealthWorkout } from '@/lib/saveHealthRecord'
import { cn } from '@/lib/utils'
import { useMarathonPlanStore, type MarathonPlan, type MarathonPlanInput } from '@/store/useMarathonPlanStore'
import { useNutritionStore, type ExerciseInput } from '@/store/useNutritionStore'
import type { ExerciseEntry } from '@/types'

const DISTANCES: { value: RaceDistance; label: string }[] = [
  { value: '10k', label: '10K' },
  { value: 'half', label: 'ฮาล์ฟ 21.1 กม.' },
  { value: 'full', label: 'ฟูล 42.2 กม.' },
]
const DISTANCE_LABEL: Record<RaceDistance, string> = { '10k': '10K', half: 'ฮาล์ฟมาราธอน', full: 'ฟูลมาราธอน' }
const LEVELS: { value: MarathonPlan['level']; label: string }[] = [
  { value: 'beginner', label: 'มือใหม่' },
  { value: 'intermediate', label: 'ระดับกลาง' },
]
const MIN_RUN_DAYS = 3
const MAX_RUN_DAYS = 5

const km = (n: number) => `${n.toLocaleString('th-TH', { maximumFractionDigits: 1 })} กม.`
const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('th-TH', options)
const dayLabel = (date: string) => formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })
const shortDate = (date: string) => formatDate(date, { day: 'numeric', month: 'short' })

const WARNING = 'rounded-xl border-2 border-amber-300 bg-amber-50 p-3 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300'

/** What a new form starts from: the plan being replaced, with a shorter distance when one was suggested. */
interface FormStart {
  raceDay?: string
  distance?: RaceDistance
  level?: MarathonPlan['level']
  runWeekdays?: number[]
}

function MarathonPlanForm({
  today,
  start,
  onSubmit,
  onCancel,
}: {
  today: string
  start: FormStart
  onSubmit: (input: MarathonPlanInput) => void
  onCancel: () => void
}) {
  const [raceDay, setRaceDay] = useState(start.raceDay && start.raceDay > today ? start.raceDay : '')
  const [distance, setDistance] = useState<RaceDistance>(start.distance ?? '10k')
  const [level, setLevel] = useState<MarathonPlan['level']>(start.level ?? 'beginner')
  const [runWeekdays, setRunWeekdays] = useState<number[]>(start.runWeekdays ?? [2, 4, 0])

  const dateError = raceDayError(raceDay, today)
  const daysOk = runWeekdays.length >= MIN_RUN_DAYS && runWeekdays.length <= MAX_RUN_DAYS
  const input: MarathonPlanInput = { raceDay, distance, level, runWeekdays: [...runWeekdays].sort((a, b) => a - b), today }
  // Only a warning: the plan can still be made.
  const shortage = !dateError && daysOk ? buildMarathonSchedule(input).shortage : null
  const suggested = shortage?.suggestedDistance

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!dateError && daysOk) onSubmit(input)
      }}
    >
      <div>
        <Label htmlFor="marathon-race-day" className="mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400">
          วันแข่ง
        </Label>
        <Input
          id="marathon-race-day"
          type="date"
          className="w-full sm:w-56"
          min={addDays(today, 1)}
          value={raceDay}
          onChange={(e) => setRaceDay(e.target.value)}
        />
        {dateError && raceDay !== '' && <p className="mt-1 text-xs text-red-500">{dateError}</p>}
      </div>
      <Choice label="ระยะ" options={DISTANCES} value={distance} onChange={setDistance} />
      <Choice label="ระดับ" options={LEVELS} value={level} onChange={setLevel} />
      <WeekdayPicker
        label={`วันที่วิ่ง (${MIN_RUN_DAYS}–${MAX_RUN_DAYS} วัน)`}
        groupLabel="วันที่จะวิ่ง"
        value={runWeekdays}
        onChange={setRunWeekdays}
      />
      {!daysOk && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          เลือก {MIN_RUN_DAYS}–{MAX_RUN_DAYS} วันต่อสัปดาห์
        </p>
      )}
      {shortage && (
        <div role="alert" className={cn('space-y-2', WARNING)}>
          <p className="flex items-start gap-2 text-sm font-bold">
            <TriangleAlert className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
            <span>
              เวลาซ้อมน้อย: {DISTANCE_LABEL[distance]}ควรมีอย่างน้อย {shortage.weeksNeeded} สัปดาห์ แต่เหลือ{' '}
              {shortage.weeksAvailable} สัปดาห์ ยังสร้างแผนได้
              {suggested ? ` หรือเลือกระยะ ${DISTANCE_LABEL[suggested]}` : ' หรือเลื่อนไปงานที่ไกลออกไป'}
            </span>
          </p>
          {suggested && (
            <Button type="button" size="sm" variant="outline" onClick={() => setDistance(suggested)}>
              เปลี่ยนเป็น {DISTANCE_LABEL[suggested]}
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="gap-1.5" disabled={!!dateError || !daysOk}>
          <Footprints className="h-4 w-4" aria-hidden /> สร้างแผน
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          ยกเลิก
        </Button>
      </div>
    </form>
  )
}

function Summary({ summary, onShorterGoal }: { summary: ProgressSummary; onShorterGoal: (d: RaceDistance | null) => void }) {
  const share = summary.plannedKm > 0 ? Math.min(1, summary.runKm / summary.plannedKm) : 0
  const shorter = summary.shorterGoal
  return (
    <div className="space-y-2">
      <div className={cn('space-y-2 rounded-xl border-2 p-3', PRIMARY_SOFT)}>
        <p className="text-sm font-black">
          วิ่งแล้ว <span className="num tabular-nums">{km(summary.runKm)}</span>
          {summary.plannedKm > 0 ? ` จากที่แผนกำหนดถึงตอนนี้ ${km(summary.plannedKm)}` : ' · ยังไม่ถึงวันซ้อมที่ต้องนับ'}
        </p>
        {summary.plannedKm > 0 && (
          <div
            role="progressbar"
            aria-label="ระยะที่วิ่งเทียบกับแผน"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
            className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <div className="h-full rounded-full bg-[var(--quest-primary-container)]" style={{ width: `${share * 100}%` }} />
          </div>
        )}
        <p className="text-xs">
          ซ้อมแล้ว {summary.doneDays} วัน · พลาด {summary.missedDays} วัน · ทั้งแผน {km(summary.totalKm)}
        </p>
        {summary.runsWithoutDistance > 0 && (
          <p className="text-xs">มี {summary.runsWithoutDistance} ครั้งที่ไม่ได้ใส่ระยะ จึงไม่รวมในระยะที่วิ่ง</p>
        )}
      </div>
      {shorter && (
        <div role="status" className={cn('space-y-2', WARNING)}>
          <p className="text-sm font-bold">
            พลาดไปหลายวันแล้ว ลองพิจารณา
            {shorter.distance ? `ลดเป้าหมายเป็น ${DISTANCE_LABEL[shorter.distance]}` : 'เลื่อนไปงานที่ไกลออกไป'} (แผนเดิมยังคงอยู่
            ไม่ปรับให้เอง)
          </p>
          <Button size="sm" variant="outline" onClick={() => onShorterGoal(shorter.distance)}>
            จัดแผนใหม่
          </Button>
        </div>
      )}
    </div>
  )
}

function Weeks({
  weeks,
  runs,
  today,
  level,
  result,
  onLog,
}: {
  level: RunLevel
  result?: RecentResult
  weeks: ScheduleWeekProgress[]
  runs: ExerciseEntry[]
  today: string
  onLog: (date: string) => void
}) {
  // A plan made late in a week can leave that first week with no run days.
  const shown = weeks.filter((w) => w.entries.length > 0)
  const found = shown.findIndex((w) => w.entries[w.entries.length - 1].date >= today)
  const currentIndex = found === -1 ? shown.length - 1 : found

  return (
    <ol className="space-y-2" aria-label="ตารางซ้อมรายสัปดาห์">
      {shown.map((week, i) => {
        const first = week.entries[0].date
        const last = week.entries[week.entries.length - 1].date
        const training = week.entries.filter((e) => e.kind !== 'race')
        const done = training.filter((e) => e.status === 'done').length
        const missed = training.filter((e) => e.status === 'missed').length
        return (
          <li key={first}>
            <details
              open={i === currentIndex}
              className="group rounded-xl border-2 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 p-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-black text-slate-800 dark:text-slate-100">
                    สัปดาห์ {i + 1}/{shown.length}
                    {i === currentIndex && last >= today ? ' · ตอนนี้' : ''}
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {first === last ? shortDate(first) : `${shortDate(first)} – ${shortDate(last)}`} ·{' '}
                    {km(training.reduce((sum, e) => sum + e.distanceKm, 0))}
                    {training.length > 0 && ` · ทำแล้ว ${done}/${training.length}`}
                    {missed > 0 && <span className="text-amber-700 dark:text-amber-400"> · พลาด {missed}</span>}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 flex-shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="divide-y divide-slate-100 border-t-2 border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {week.entries.map((entry) => {
                  const logged = runs.filter((r) => r.date === entry.date)
                  // The pace to compare with is the main part's, not the warm up's.
                  const main = sessionSteps(entry, level).find((s) => s.part === 'main')
                  const target = result && main ? formatPaceRange(paceZones(result)[main.zone]) : null
                  return (
                    <li key={entry.date} className={cn('flex items-center gap-2 p-3', entry.date === today && PRIMARY_SOFT)}>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {dayLabel(entry.date)}
                          {entry.date === today ? ' · วันนี้' : ''}
                        </p>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          {RUN_KIND[entry.kind].name} {km(entry.distanceKm)}
                          <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">{RUN_KIND[entry.kind].thai}</span>
                        </p>
                        {main && (
                          <details open={entry.date === today && entry.status !== 'done'}>
                            <summary className="cursor-pointer text-xs font-bold text-sky-700 dark:text-sky-400">
                              วิธีซ้อม{target ? ` · pace ${target}` : ''}
                            </summary>
                            <div className="pt-1">
                              <RunGuide run={entry} level={level} result={result} />
                            </div>
                          </details>
                        )}
                        {logged.map((r) => {
                          const pace = formatPace(r.minutes, r.distanceKm)
                          return (
                            <p key={r.id} className="text-xs text-slate-600 dark:text-slate-300">
                              วิ่งจริง {r.distanceKm !== undefined ? `${km(r.distanceKm)} · ` : ''}
                              {r.minutes} นาที{pace ? ` · pace ${pace}` : ''}
                              {pace && target ? ` (เป้าช่วงหลัก ${target})` : ''}
                            </p>
                          )
                        })}
                      </div>
                      {entry.status === 'done' ? (
                        <span className={cn('inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold', PRIMARY_FILL)}>
                          <Check className="h-3 w-3" aria-hidden /> ทำแล้ว
                        </span>
                      ) : (
                        <div className="flex flex-shrink-0 flex-col items-end gap-1">
                          {entry.status === 'missed' && (
                            <span className="rounded-full border-2 border-amber-300 px-2 py-0.5 text-xs font-bold text-amber-700 dark:border-amber-500/40 dark:text-amber-400">
                              พลาด
                            </span>
                          )}
                          {entry.date <= today && (
                            <Button
                              size="sm"
                              variant={entry.date === today ? 'default' : 'outline'}
                              className="gap-1"
                              aria-label={`บันทึกวิ่ง ${dayLabel(entry.date)}`}
                              onClick={() => onLog(entry.date)}
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden /> บันทึกวิ่ง
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </details>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * The Marathon Plan on the exercise page, beside the Weekly Plan: make one, see
 * its weeks, log a day's run and follow how much of it has been run.
 */
export function MarathonPlanSection() {
  const plan = useMarathonPlanStore((s) => s.plan)
  const createPlan = useMarathonPlanStore((s) => s.createPlan)
  const deletePlan = useMarathonPlanStore((s) => s.deletePlan)
  const exercise = useNutritionStore((s) => s.exercise)
  const weightKg = useNutritionStore((s) => s.profile?.weightKg ?? null)
  /** Set while the form is open. */
  const [formStart, setFormStart] = useState<FormStart | null>(null)
  const [pending, setPending] = useState<MarathonPlanInput | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [logDate, setLogDate] = useState<string | null>(null)

  const today = todayKey()
  const runs = exercise.filter((e) => e.activity === 'run')
  const daysLeft = plan ? daysBetween(today, plan.raceDay) : 0

  const save = (input: MarathonPlanInput) => {
    createPlan(input, { replace: true })
    setPending(null)
    setFormStart(null)
    toast.success('สร้างแผนซ้อมวิ่งแล้ว')
  }

  const setRecentResult = useMarathonPlanStore((s) => s.setRecentResult)

  const logRun = (input: ExerciseInput) => {
    setLogDate(null)
    const result = saveHealthWorkout(input)
    showUndoToast(result.message, result.undo)
  }

  return (
    <section
      aria-labelledby="marathon-plan-title"
      className={cn(
        'space-y-3 rounded-2xl border-2 border-[var(--quest-outline-variant)] bg-white p-4 dark:bg-slate-900',
        tactileShadow[4],
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="marathon-plan-title" className="font-black text-slate-800 dark:text-slate-100">
            ซ้อมวิ่ง
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {plan
              ? `${DISTANCE_LABEL[plan.distance]} · วันแข่ง ${formatDate(plan.raceDay, { day: 'numeric', month: 'short', year: 'numeric' })}${
                  daysLeft > 0 ? ` · อีก ${daysLeft} วัน` : daysLeft === 0 ? ' · แข่งวันนี้' : ''
                }`
              : 'ตั้งวันแข่งและระยะ แล้วรับตารางซ้อมย้อนจากวันแข่ง'}
          </p>
        </div>
        {plan && !formStart && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setFormStart(plan)}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden /> จัดแผนใหม่
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setDeleting(true)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> ลบแผน
            </Button>
          </div>
        )}
      </div>

      {formStart ? (
        <MarathonPlanForm
          today={today}
          start={formStart}
          onSubmit={(input) => (plan ? setPending(input) : save(input))}
          onCancel={() => setFormStart(null)}
        />
      ) : !plan ? (
        <Button className="gap-1.5" onClick={() => setFormStart({})}>
          <Footprints className="h-4 w-4" aria-hidden /> สร้างแผนซ้อมวิ่ง
        </Button>
      ) : (
        <>
          {daysLeft < 0 && <p className="text-sm font-bold text-slate-600 dark:text-slate-300">วันแข่งผ่านไปแล้ว จัดแผนใหม่สำหรับงานถัดไปได้เลย</p>}
          <Summary
            summary={summarizeProgress(plan, exercise, today)}
            onShorterGoal={(distance) => setFormStart({ ...plan, distance: distance ?? plan.distance })}
          />
          <PaceCard result={plan.recentResult} raceDistance={plan.distance} runs={runs} today={today} onSave={setRecentResult} />
          {!plan.schedule.version && daysLeft > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              แผนนี้สร้างก่อนมีวัน Tempo และ Interval กด “จัดแผนใหม่” ถ้าต้องการ (ตารางจะเริ่มนับใหม่จากวันนี้)
            </p>
          )}
          <Weeks
            weeks={withDayStatus(plan.schedule.weeks, exercise, today)}
            runs={runs}
            today={today}
            level={plan.level}
            result={plan.recentResult}
            onLog={setLogDate}
          />
        </>
      )}

      <ExerciseForm
        open={logDate !== null}
        onOpenChange={(open) => !open && setLogDate(null)}
        date={logDate ?? today}
        editing={null}
        initialActivity="run"
        weightKg={weightKg}
        fallbackWeightKg={FALLBACK_WEIGHT_KG}
        onSubmit={logRun}
      />
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="แทนแผนซ้อมวิ่งเดิม?"
        description="ตารางเดิมจะถูกแทนด้วยแผนใหม่ (บันทึกการวิ่งยังอยู่ครบ)"
        confirmLabel="แทนแผนเดิม"
        onConfirm={() => pending && save(pending)}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="ลบแผนซ้อมวิ่ง?"
        description="ตารางซ้อมจะถูกลบ (บันทึกการวิ่งยังอยู่ครบ)"
        confirmLabel="ลบแผน"
        onConfirm={() => {
          deletePlan()
          setDeleting(false)
          toast.success('ลบแผนซ้อมวิ่งแล้ว')
        }}
      />
    </section>
  )
}
