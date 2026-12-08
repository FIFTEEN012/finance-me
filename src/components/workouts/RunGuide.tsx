/** How to run one scheduled day: its steps, target paces and rough duration. */
import type { ScheduleEntry } from '@/lib/marathonSchedule'
import {
  EFFORT, formatPaceRange, paceZones, sessionSeconds, sessionSteps,
  type RecentResult, type RunLevel, type RunStep,
} from '@/lib/runPace'

const PART: Record<RunStep['part'], string> = { warmup: 'อุ่นเครื่อง', main: 'ช่วงหลัก', cooldown: 'คูลดาวน์' }

const km = (n: number) => `${n.toLocaleString('th-TH', { maximumFractionDigits: 1 })} กม.`
const rest = (seconds: number) => (seconds % 60 === 0 ? `${seconds / 60} นาที` : `${seconds} วินาที`)

type Run = Pick<ScheduleEntry, 'kind' | 'distanceKm'>

export function RunGuide({ run, level, result }: { run: Run; level: RunLevel; result?: RecentResult }) {
  const steps = sessionSteps(run, level)
  if (steps.length === 0) return null
  const zones = result && paceZones(result)
  const single = steps.length === 1

  return (
    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
      <ol className="space-y-1">
        {steps.map((step) => (
          <li key={step.part}>
            <span className="font-bold">{single ? 'วิ่งต่อเนื่อง' : PART[step.part]}</span>{' '}
            {step.reps && step.repMeters
              ? `${step.reps} × ${step.repMeters} ม. พัก${step.zone === 'interval' && level === 'beginner' ? 'เดิน' : 'จ็อก'} ${rest(step.restSeconds ?? 0)}`
              : km(step.km)}
            <span className="block text-slate-500 dark:text-slate-400">
              {zones ? `pace ${formatPaceRange(zones[step.zone])}` : EFFORT[step.zone]}
            </span>
          </li>
        ))}
      </ol>
      {zones && <p className="font-bold">ใช้เวลาประมาณ {Math.round(sessionSeconds(steps, zones) / 60)} นาที</p>}
    </div>
  )
}
