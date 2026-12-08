'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Dumbbell } from 'lucide-react'

import { PreRunFood } from '@/components/today/PreRunFood'
import { Button } from '@/components/ui/button'
import { RunGuide } from '@/components/workouts/RunGuide'
import { RUN_KIND } from '@/lib/runPace'
import { exerciseToday } from '@/lib/todayActions'
import { useMarathonPlanStore } from '@/store/useMarathonPlanStore'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useWorkoutPlanStore } from '@/store/useWorkoutPlanStore'

const DONE = (
  <span className="flex shrink-0 items-center gap-1 text-sm text-emerald-700 dark:text-emerald-400">
    <Check className="h-4 w-4" aria-hidden /> ทำแล้ว
  </span>
)

/** What the Weekly Plan and Marathon Plan ask for today. */
export function ExerciseRow({ today }: { today: string }) {
  const router = useRouter()
  const weekly = useWorkoutPlanStore((s) => s.weekly)
  const openWeeklyDay = useWorkoutPlanStore((s) => s.openWeeklyDay)
  const marathon = useMarathonPlanStore((s) => s.plan)
  const sessions = useNutritionStore((s) => s.exercise)
  const day = exerciseToday(weekly, marathon, sessions, today)

  return (
    <section aria-labelledby="today-exercise" className="space-y-2 rounded-2xl border-2 border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h3 id="today-exercise" className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
        <Dumbbell className="h-4 w-4" aria-hidden /> ออกกำลังวันนี้
      </h3>

      {day.weekly && (
        <div className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-200">
          <p>ตามแผนประจำสัปดาห์</p>
          {day.weekly === 'done' ? DONE : (
            <Button
              type="button"
              size="sm"
              onClick={() => { if (openWeeklyDay(today)) router.push('/workouts#plan-editor') }}
            >
              เริ่ม
            </Button>
          )}
        </div>
      )}

      {day.run && (
        <div className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-200">
          <p>{RUN_KIND[day.run.kind].name} ({RUN_KIND[day.run.kind].thai}) {day.run.distanceKm.toLocaleString('th-TH')} กม.</p>
          {day.run.status === 'done' ? DONE : (
            <Link href="/workouts" className="shrink-0 text-emerald-700 underline dark:text-emerald-400">ไปที่แผนวิ่ง</Link>
          )}
        </div>
      )}

      {marathon && day.run && day.run.status !== 'done' && (
        <>
          <RunGuide run={day.run} level={marathon.level} result={marathon.recentResult} />
          <PreRunFood run={day.run} />
        </>
      )}

      {!day.weekly && !day.run && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {day.hasAnyPlan ? 'วันนี้เป็นวันพัก' : (
            <>
              ยังไม่มีแผนออกกำลัง{' '}
              <Link href="/workouts" className="text-emerald-700 underline dark:text-emerald-400">สร้างแผน</Link>
            </>
          )}
        </p>
      )}
    </section>
  )
}
