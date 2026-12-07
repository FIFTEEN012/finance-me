'use client'

import { pillToggleClass } from '@/components/workouts/questTones'
import { cn } from '@/lib/utils'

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
export const WEEKDAY_LABEL = Object.fromEntries(WEEKDAYS.map((d) => [d.value, d.label])) as Record<number, string>

/** A row of weekday toggles; any number may be chosen, the caller checks how many. */
export function WeekdayPicker({
  label,
  groupLabel,
  value,
  onChange,
}: {
  label: string
  groupLabel: string
  value: number[]
  onChange: (v: number[]) => void
}) {
  return (
    <div role="group" aria-label={groupLabel} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 w-full text-xs font-bold text-slate-500 sm:w-auto dark:text-slate-400">{label}</span>
      {WEEKDAYS.map((d) => {
        const active = value.includes(d.value)
        return (
          <button
            key={d.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? value.filter((v) => v !== d.value) : [...value, d.value])}
            className={cn(pillToggleClass(active), 'h-9 min-w-9 px-2 text-xs')}
          >
            {d.label}
          </button>
        )
      })}
    </div>
  )
}
