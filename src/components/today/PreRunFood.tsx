import { preRunFood } from '@/lib/preRunFood'
import type { ScheduleEntry } from '@/lib/marathonSchedule'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'

/** What to eat before today's run. */
export function PreRunFood({ run }: { run: Pick<ScheduleEntry, 'kind' | 'distanceKm'> }) {
  const avoid = useDailyPlanStore((s) => s.settings.avoid)
  const { note, windows } = preRunFood(run, avoid)

  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">กินก่อนวิ่ง</p>
      <p className="text-xs text-slate-600 dark:text-slate-300">{note}</p>
      {windows.map((w) => (
        <div key={w.when} className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">{w.when} (เลือกอย่างใดอย่างหนึ่ง)</p>
          <ul className="flex flex-wrap gap-1">
            {w.options.map((option) => (
              <li
                key={option.label}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span aria-hidden>{option.icons.join('')}</span>
                <span className="min-w-0 break-words">{option.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
