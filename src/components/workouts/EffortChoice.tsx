'use client'

import { EFFORT_RATINGS } from '@/lib/effortRating'
import { cn } from '@/lib/utils'
import type { EffortRating } from '@/types'

/** Optional Effort Rating (ความหนัก) chips; tapping the chosen one again clears it. */
export function EffortChoice({ value, onChange }: { value: EffortRating | undefined; onChange: (v: EffortRating | undefined) => void }) {
  return (
    <div role="group" aria-label="ความหนัก" className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 w-full text-sm sm:w-auto">
        ความหนัก <span className="text-xs text-slate-500 dark:text-slate-400">(ไม่บังคับ)</span>
      </span>
      {EFFORT_RATINGS.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? undefined : o.value)}
            className={cn(
              'min-h-9 rounded-full border-2 px-4 py-1 text-sm font-bold transition-colors',
              active
                ? 'border-emerald-500 bg-emerald-500 text-white dark:border-emerald-500 dark:bg-emerald-600'
                : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-500/50',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
