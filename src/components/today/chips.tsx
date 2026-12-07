import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'
import type { DishTag } from '@/types'

export const TAG_LABELS: { value: DishTag; label: string }[] = [
  { value: 'pork', label: 'หมู' },
  { value: 'beef', label: 'เนื้อวัว' },
  { value: 'chicken', label: 'ไก่' },
  { value: 'seafood', label: 'อาหารทะเล' },
  { value: 'egg', label: 'ไข่' },
  { value: 'dairy', label: 'นม' },
  { value: 'nut', label: 'ถั่ว' },
  { value: 'gluten', label: 'แป้งสาลี' },
]

/** A button that is either picked or not. */
export function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1.5 text-sm',
        pressed
          ? 'border-emerald-600 bg-emerald-600 text-white'
          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200',
      )}
    >
      {children}
    </button>
  )
}
