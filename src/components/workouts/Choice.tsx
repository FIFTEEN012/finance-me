'use client'

import { pillToggleClass } from '@/components/workouts/questTones'
import { cn } from '@/lib/utils'

/** A labelled row of single-choice chips. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 w-full text-xs font-bold text-slate-500 sm:w-auto dark:text-slate-400">{label}</span>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(pillToggleClass(active), 'px-3 py-1 text-xs')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
