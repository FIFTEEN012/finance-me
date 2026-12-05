'use client'

// Pieces of the Quick Entry panel (see QuickEntry.tsx).
import { forwardRef, useState } from 'react'
import { format, subDays } from 'date-fns'
import { CalendarDays, Delete, Search } from 'lucide-react'

import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CategoryIcon } from '@/components/shared/CategoryIcon'
import type { QuickEntryTab, QuickEntryType } from '@/lib/quickEntry'
import { cn } from '@/lib/utils'
import type { Category } from '@/types'

const dateKey = (d: Date) => format(d, 'yyyy-MM-dd')
const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "1250.5" → "1,250.5" (keeps what was typed after the point). */
export function formatTypedAmount(amount: string): string {
  if (!amount) return '0'
  const [whole, decimals] = amount.split('.')
  const grouped = Number(whole || '0').toLocaleString('en-US')
  return decimals !== undefined ? `${grouped}.${decimals}` : grouped
}

export function TypeToggle({ value, onChange }: { value: QuickEntryTab; onChange: (t: QuickEntryTab) => void }) {
  return (
    <div role="group" aria-label="ประเภทรายการ" className="inline-flex whitespace-nowrap rounded-2xl border-2 border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
      {([
        ['EXPENSE', 'รายจ่าย'],
        ['INCOME', 'รายรับ'],
        ['HEALTH', 'สุขภาพ & ของใช้'],
      ] as const).map(([type, label]) => (
        <button
          key={type}
          type="button"
          aria-pressed={value === type}
          onClick={() => onChange(type)}
          className={cn(
            'rounded-xl px-4 py-1.5 text-sm font-black transition-colors motion-reduce:transition-none',
            value === type
              ? type === 'EXPENSE'
                ? 'bg-rose-500 text-white shadow-[0_2px_0_0_#be123c]'
                : type === 'INCOME'
                  ? 'bg-[var(--quest-primary-container)] text-white shadow-[0_2px_0_0_var(--quest-primary)]'
                  : 'bg-sky-500 text-white shadow-[0_2px_0_0_#0369a1]'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** A rounded badge in the category's own colour. */
export function CategoryBadge({ category, size = 'md' }: { category: Category; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={cn('flex shrink-0 items-center justify-center rounded-2xl text-white', size === 'sm' ? 'size-8' : 'size-11')}
      style={{ backgroundColor: category.color, boxShadow: `0 3px 0 0 color-mix(in srgb, ${category.color} 70%, black)` }}
    >
      <CategoryIcon name={category.icon} className={size === 'sm' ? 'size-4' : 'size-5'} strokeWidth={2.5} />
    </span>
  )
}

export const AmountDisplay = forwardRef<HTMLDivElement, {
  amount: string
  category: Category
  type: QuickEntryType
  onChangeCategory: () => void
}>(function AmountDisplay({ amount, category, type, onChangeCategory }, ref) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onChangeCategory}
        aria-label={`หมวด ${category.name} (เปลี่ยนหมวด)`}
        className="flex min-w-0 shrink items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-2 py-1.5 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600"
      >
        <CategoryBadge category={category} size="sm" />
        <span className="max-w-[8rem] truncate text-sm font-black text-slate-800 dark:text-white">{category.name}</span>
      </button>
      <div
        ref={ref}
        tabIndex={-1}
        aria-live="polite"
        aria-label={`จำนวนเงิน ${formatTypedAmount(amount)} บาท`}
        className={cn(
          'ml-auto min-w-0 truncate rounded-lg text-right text-4xl font-black tabular-nums tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:text-5xl',
          amount ? 'text-slate-900 dark:text-white' : 'text-slate-300 dark:text-slate-600'
        )}
      >
        <span className={cn('mr-1 text-2xl', type === 'EXPENSE' ? 'text-rose-500' : 'text-[var(--quest-primary-container)]')}>฿</span>
        {formatTypedAmount(amount)}
      </div>
    </div>
  )
})

const PAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back']

export function NumberPad({ onPress }: { onPress: (key: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="แป้นตัวเลข">
      {PAD_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onPress(k)}
          aria-label={k === 'back' ? 'ลบตัวเลข' : k === '.' ? 'จุดทศนิยม' : k}
          className="flex h-12 items-center justify-center rounded-2xl border-2 border-b-4 border-slate-200 bg-white text-2xl font-black text-slate-800 active:translate-y-[2px] active:border-b-2 motion-reduce:active:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {k === 'back' ? <Delete className="size-6" aria-hidden /> : k}
        </button>
      ))}
    </div>
  )
}

/** วันนี้ / เมื่อวาน chips plus the app's calendar for any other day. */
export function DateChips({ date, onChange, onCalendarOpenChange }: {
  date: string
  onChange: (date: string) => void
  /** The calendar is open: Quick Entry leaves Esc to it. */
  onCalendarOpenChange?: (open: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const today = dateKey(new Date())
  const yesterday = dateKey(subDays(new Date(), 1))
  const custom = date !== today && date !== yesterday
  const chip = (active: boolean) =>
    cn(
      'rounded-full border-2 px-3 py-1 text-xs font-black transition-colors motion-reduce:transition-none',
      active
        ? 'border-sky-600 bg-sky-500 text-white'
        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
    )
  const setCalendarOpen = (next: boolean) => {
    setOpen(next)
    onCalendarOpenChange?.(next)
  }

  return (
    <div className="flex items-center gap-2" role="group" aria-label="วันที่">
      <button type="button" aria-pressed={date === today} className={chip(date === today)} onClick={() => onChange(today)}>วันนี้</button>
      <button type="button" aria-pressed={date === yesterday} className={chip(date === yesterday)} onClick={() => onChange(yesterday)}>เมื่อวาน</button>
      <Popover open={open} onOpenChange={setCalendarOpen}>
        <PopoverTrigger
          aria-label={custom ? `วันที่ ${format(fromKey(date), 'd/M/yyyy')} (เลือกวันอื่น)` : 'เลือกวันอื่น'}
          className={cn(chip(custom), 'flex items-center gap-1')}
        >
          <CalendarDays className="size-3.5" aria-hidden />
          {custom && format(fromKey(date), 'd/M/yy')}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start" side="top">
          <Calendar
            mode="single"
            selected={fromKey(date)}
            disabled={{ after: new Date() }}
            onSelect={(d) => {
              if (!d) return
              onChange(dateKey(d))
              setCalendarOpen(false)
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

/** Searchable list of every category of a type (no create). */
export function AllCategoriesList({ categories, onPick }: { categories: Category[]; onPick: (c: Category) => void }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <label className="flex h-10 shrink-0 items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-3 focus-within:border-sky-400 dark:border-slate-700 dark:bg-slate-800">
        <Search className="size-4 text-slate-400" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาหมวดหมู่"
          aria-label="ค้นหาหมวดหมู่"
          className="w-full bg-transparent text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400 dark:text-white"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && shown[0]) {
              e.preventDefault()
              onPick(shown[0])
            }
          }}
        />
      </label>
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="หมวดหมู่">
        {shown.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onPick(c)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-100 focus-visible:bg-slate-100 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
            >
              <CategoryBadge category={c} size="sm" />
              <span className="text-sm font-bold text-slate-800 dark:text-white">{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="px-2 py-4 text-center text-sm text-slate-400">ไม่พบหมวดหมู่</p>}
    </div>
  )
}
