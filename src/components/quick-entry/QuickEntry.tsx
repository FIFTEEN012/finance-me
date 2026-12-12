'use client'

/**
 * Quick Entry (GLOSSARY): the + button opens a wheel of the most-used
 * categories; picking one shows the amount pad; "บันทึก" saves a transaction.
 * Rules (ranking, amount, layout, keys) live in src/lib/quickEntry.ts.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { Activity, Camera, Dumbbell, GlassWater, LayoutGrid, Package, Plus, ReceiptText, Utensils, X } from 'lucide-react'
import { toast } from 'sonner'

import {
  HEALTH_ITEMS,
  WHEEL_CATEGORY_COUNT,
  WHEEL_LABEL_GAP,
  mostUsedCategories,
  opensQuickEntry,
  pressAmountKey,
  quickEntryAmount,
  quickEntryKeyAction,
  wheelLayout,
  type HealthItemId,
  type QuickEntryStage,
  type QuickEntryTab,
  type QuickEntryType,
} from '@/lib/quickEntry'
import { CLOSE_SIZE, DESKTOP_MIN_WIDTH, DESKTOP_PLUS, DESKTOP_PLUS_CENTER, PHONE_PLUS_CENTER } from '@/lib/quickEntryPlus'
import { saveQuickEntry } from '@/lib/saveQuickEntry'
import { FOOD_PHOTO_TYPES } from '@/lib/foodPhotoClient'
import { cn } from '@/lib/utils'
import { useCategoryStore } from '@/store/useCategoryStore'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'
import { useTransactionStore } from '@/store/useTransactionStore'
import type { Category } from '@/types'
import { showQuickEntryToast } from './quickEntryToast'
import { PurchasePhotoDialog } from './PurchasePhotoDialog'
import { SlipPhotoDialog } from './SlipPhotoDialog'
import { DESKTOP_PLUS_BUTTON_CLASS, PLUS_BUTTON_CLASS, PLUS_ICON_CLASS } from './plusButton'
import { AllCategoriesList, AmountDisplay, CategoryBadge, DateChips, NumberPad, TypeToggle } from './QuickEntryParts'


const todayKey = () => format(new Date(), 'yyyy-MM-dd')

const PHOTO_BUTTON_CLASS =
  'flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-white/80 px-3 py-2 text-xs font-black text-white outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white'

const HEALTH_LOOK: Record<HealthItemId, { Icon: typeof Utensils; color: string }> = {
  food: { Icon: Utensils, color: '#ef4444' },
  water: { Icon: GlassWater, color: '#0ea5e9' },
  workout: { Icon: Activity, color: '#f97316' },
  moves: { Icon: Dumbbell, color: '#8b5cf6' },
  supply: { Icon: Package, color: '#14b8a6' },
}

/** One button of the wheel: a most-used category, "ทั้งหมด…", or a Health Tab item. */
interface WheelSlot {
  key: string
  label: string
  /** Read aloud instead of the label. */
  name: string
  /** Absent on "ทั้งหมด…", which has no number key. */
  badge?: (size: 'sm' | 'md') => ReactNode
  select: () => void
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || !el.tagName) return false
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable
}

function subscribeResize(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}
const viewportSnapshot = () => `${window.innerWidth}x${window.innerHeight}`
const serverViewport = () => '375x667'

function useViewport() {
  const [width, height] = useSyncExternalStore(subscribeResize, viewportSnapshot, serverViewport).split('x').map(Number)
  return { width, height }
}

/** The floating + at the bottom centre on desktop (phones use the one in BottomNav). */
export function QuickEntryButton() {
  const setOpen = useQuickEntryStore((s) => s.setOpen)
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="บันทึกด่วน"
      aria-keyshortcuts="N"
      title="บันทึกด่วน (N)"
      className={DESKTOP_PLUS_BUTTON_CLASS}
      style={{ bottom: DESKTOP_PLUS.bottom, width: DESKTOP_PLUS.size, height: DESKTOP_PLUS.size }}
    >
      <Plus className={PLUS_ICON_CLASS} aria-hidden />
    </button>
  )
}

/** Mounts Quick Entry and its N shortcut. */
export function QuickEntry() {
  const open = useQuickEntryStore((s) => s.open)
  const setOpen = useQuickEntryStore((s) => s.setOpen)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (useQuickEntryStore.getState().open) return
      const press = {
        key: e.key,
        typing: isTyping(e.target),
        modifier: e.ctrlKey || e.metaKey || e.altKey,
        dialogOpen: !!document.querySelector('[role="dialog"], [role="alertdialog"]'),
      }
      if (!opensQuickEntry(press)) return
      e.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])

  return (
    <>
      {open && createPortal(<QuickEntryOverlay onClose={() => setOpen(false)} />, document.body)}
      {/* Outside the overlay, so closing the wheel does not close the draft. */}
      <PurchasePhotoDialog />
      <SlipPhotoDialog />
    </>
  )
}

function QuickEntryOverlay({ onClose }: { onClose: () => void }) {
  const categories = useCategoryStore((s) => s.categories)
  const transactions = useTransactionStore((s) => s.transactions)

  const [stage, setStage] = useState<QuickEntryStage>('wheel')
  const [tab, setTab] = useState<QuickEntryTab>('EXPENSE')
  // The Health Tab has no categories or amount, so the money state stays on expense.
  const type: QuickEntryType = tab === 'HEALTH' ? 'EXPENSE' : tab
  const setHealthForm = useQuickEntryStore((s) => s.setHealthForm)
  const router = useRouter()
  const setPurchaseFile = useQuickEntryStore((s) => s.setPurchaseFile)
  const purchaseInput = useRef<HTMLInputElement>(null)
  const setSlip = useQuickEntryStore((s) => s.setSlip)
  const slipInput = useRef<HTMLInputElement>(null)
  const [category, setCategory] = useState<Category | null>(null)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayKey)
  const [note, setNote] = useState('')
  const [fanned, setFanned] = useState(false)
  const calendarOpen = useRef(false)
  const saving = useRef(false)

  const dialogRef = useRef<HTMLDivElement>(null)
  const firstItemRef = useRef<HTMLButtonElement>(null)
  const amountRef = useRef<HTMLDivElement>(null)

  const { width, height } = useViewport()
  const anchorBottom = width >= DESKTOP_MIN_WIDTH ? DESKTOP_PLUS_CENTER : PHONE_PLUS_CENTER
  const top = useMemo(
    () => mostUsedCategories(categories, transactions, type, new Date()),
    [categories, transactions, type]
  )
  const all = useMemo(() => categories.filter((c) => c.type === type), [categories, type])
  const wheelCount = tab === 'HEALTH' ? HEALTH_ITEMS.length : top.length + 1
  const layout = useMemo(
    () => wheelLayout({ count: wheelCount, width, height, anchorBottom }),
    [wheelCount, width, height, anchorBottom]
  )
  const canSave = !!category && quickEntryAmount(amount) !== null
  const wheelShown = fanned && stage === 'wheel'

  // Fan out on the next frame so the items animate from the + (instant with reduced motion).
  useEffect(() => {
    const id = requestAnimationFrame(() => setFanned(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Give focus back to whatever had it when Quick Entry closes.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    return () => {
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  // Move focus with the stage: first wheel item, the search box (autoFocus), or the amount.
  useEffect(() => {
    if (stage === 'wheel') firstItemRef.current?.focus()
    if (stage === 'amount') amountRef.current?.focus()
  }, [stage])

  function pick(c: Category) {
    setCategory(c)
    setStage('amount')
  }

  function changeTab(next: QuickEntryTab) {
    setTab(next)
    setCategory(null)
  }

  function pickHealth(id: HealthItemId) {
    onClose()
    if (id === 'moves') router.push('/workouts')
    else setHealthForm(id)
  }

  function save() {
    if (saving.current || !canSave) return
    saving.current = true
    try {
      const saved = saveQuickEntry({ type, category, amount, date, note })
      onClose()
      showQuickEntryToast(saved.message, saved, saved.addFood ? category?.name : undefined)
    } catch (error) {
      saving.current = false
      toast.error(error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ')
    }
  }

  // What the wheel shows for the selected tab.
  const slots: WheelSlot[] =
    tab === 'HEALTH'
      ? HEALTH_ITEMS.map(({ id, label }) => {
          const { Icon, color } = HEALTH_LOOK[id]
          return {
            key: id,
            label,
            name: label,
            badge: (size) => (
              <span
                aria-hidden
                className={cn('flex shrink-0 items-center justify-center rounded-2xl text-white', size === 'sm' ? 'size-8' : 'size-11')}
                style={{ backgroundColor: color, boxShadow: `0 3px 0 0 color-mix(in srgb, ${color} 70%, black)` }}
              >
                <Icon className={size === 'sm' ? 'size-4' : 'size-5'} strokeWidth={2.5} />
              </span>
            ),
            select: () => pickHealth(id),
          }
        })
      : [
          ...top.map((c): WheelSlot => ({
            key: c.id,
            label: c.name,
            name: c.name,
            badge: (size) => <CategoryBadge category={c} size={size} />,
            select: () => pick(c),
          })),
          { key: 'all', label: 'ทั้งหมด…', name: 'หมวดหมู่ทั้งหมด', select: () => setStage('all') },
        ]

  // Desktop keys while open (see quickEntryKeyAction).
  const keyState = useRef({ stage, slots, save, onClose })
  keyState.current = { stage, slots, save, onClose }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (calendarOpen.current || e.defaultPrevented) return
      const s = keyState.current
      // Enter on a focused button (a chip, a pad key) presses that button.
      if (e.key === 'Enter' && (e.target as HTMLElement | null)?.tagName === 'BUTTON') return
      const action = quickEntryKeyAction({
        stage: s.stage,
        key: e.key,
        typing: isTyping(e.target),
        modifier: e.ctrlKey || e.metaKey || e.altKey,
      })
      if (!action) return
      e.preventDefault()
      if (action.kind === 'close') s.onClose()
      else if (action.kind === 'back') setStage('wheel')
      else if (action.kind === 'save') s.save()
      else if (action.kind === 'press') setAmount((cur) => pressAmountKey(cur, action.key))
      else if (action.kind === 'pick') {
        const slot = s.slots[action.index]
        // "ทั้งหมด…" has no number key.
        if (slot?.badge) slot.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Keep Tab inside Quick Entry.
  function trapTab(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab' || !dialogRef.current) return
    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex="0"]')
    ).filter((el) => !el.closest('[inert]'))
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-entry-title"
      onKeyDown={trapTab}
      className="fixed inset-0 z-50"
    >
      <h2 id="quick-entry-title" className="sr-only">บันทึกด่วน</h2>

      <div
        aria-hidden
        onClick={onClose}
        className={cn(
          'absolute inset-0 bg-slate-950/75 backdrop-blur-[2px] transition-opacity duration-200 motion-reduce:transition-none',
          fanned ? 'opacity-100' : 'opacity-0'
        )}
      />

      {/* The wheel: type toggle above an arc of categories around the + */}
      <div inert={stage !== 'wheel'}>
        <div
          className={cn(
            'absolute left-1/2 flex -translate-x-1/2 items-center transition-opacity duration-200 motion-reduce:transition-none',
            wheelShown ? 'opacity-100' : 'pointer-events-none opacity-0'
          )}
          style={{ bottom: layout.controls.bottom }}
        >
          <TypeToggle value={tab} onChange={changeTab} />
        </div>

        <ul aria-label={tab === 'HEALTH' ? 'สุขภาพและของใช้' : tab === 'EXPENSE' ? 'หมวดรายจ่ายที่ใช้บ่อย' : 'หมวดรายรับที่ใช้บ่อย'}>
          {slots.map((slot, i) => {
            const pos = layout.items[i]
            if (!pos) return null
            const { label, badge } = slot
            return (
              <li key={slot.key}>
                <button
                  ref={i === 0 ? firstItemRef : undefined}
                  type="button"
                  onClick={slot.select}
                  aria-label={slot.name}
                  aria-keyshortcuts={badge && i < WHEEL_CATEGORY_COUNT ? String(i + 1) : undefined}
                  className={cn(
                    'group absolute flex flex-col items-center rounded-2xl p-0 outline-none transition-[transform,opacity] duration-300 ease-out focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none',
                    wheelShown ? 'opacity-100' : 'pointer-events-none opacity-0'
                  )}
                  style={{
                    width: layout.itemWidth,
                    height: layout.itemHeight,
                    gap: WHEEL_LABEL_GAP,
                    left: `calc(50% + ${pos.dx - layout.itemWidth / 2}px)`,
                    bottom: anchorBottom + pos.dy - layout.itemHeight / 2,
                    transform: wheelShown ? 'none' : `translate(${-pos.dx}px, ${pos.dy}px) scale(0.3)`,
                    transitionDelay: wheelShown ? `${i * 18}ms` : '0ms',
                  }}
                >
                  {!badge ? (
                    <span aria-hidden className="flex items-center justify-center rounded-2xl border-2 border-dashed border-white/80 text-white group-hover:bg-white/10" style={{ width: layout.badge, height: layout.badge }}>
                      <LayoutGrid className="size-5" />
                    </span>
                  ) : (
                    <span className="relative transition-transform group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                      {badge(layout.badge < 44 ? 'sm' : 'md')}
                      <span aria-hidden className="absolute -right-1.5 -top-1.5 hidden size-4 items-center justify-center rounded-full bg-white text-[9px] font-black text-slate-700 lg:flex">
                        {i + 1}
                      </span>
                    </span>
                  )}
                  {/* Thai wraps at word boundaries (the browser's Thai line breaking); widths in wheelLayout fit a 12-character word per line. */}
                  <span
                    aria-hidden
                    lang="th"
                    className="line-clamp-2 w-full text-center font-black text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]"
                    style={{ fontSize: layout.label.fontSize, lineHeight: `${layout.label.lineHeight}px` }}
                  >
                    {label}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {tab !== 'HEALTH' && (
        <div inert={stage !== 'wheel'}>
          <input
            ref={slipInput}
            type="file"
            accept={FOOD_PHOTO_TYPES.join(',')}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              onClose()
              setSlip({ file, type })
            }}
          />
          <input
            ref={purchaseInput}
            type="file"
            accept={FOOD_PHOTO_TYPES.join(',')}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              onClose()
              setPurchaseFile(file)
            }}
          />
          <div
            className={cn(
              'absolute left-1/2 flex -translate-x-1/2 items-center gap-2 transition-opacity duration-200 motion-reduce:transition-none',
              wheelShown ? 'opacity-100' : 'pointer-events-none opacity-0'
            )}
            // Kept on screen on short (landscape) screens.
            style={{ bottom: Math.min(layout.controls.bottom + 56, height - 48) }}
          >
            <button type="button" onClick={() => slipInput.current?.click()} className={PHOTO_BUTTON_CLASS}>
              <ReceiptText className="size-4" aria-hidden /> ถ่ายสลิป/ใบเสร็จ
            </button>
            {tab === 'EXPENSE' && (
              <button type="button" onClick={() => purchaseInput.current?.click()} className={PHOTO_BUTTON_CLASS}>
                <Camera className="size-4" aria-hidden /> ถ่ายของที่ซื้อ
              </button>
            )}
          </div>
        </div>
      )}

      {/* The + becomes × to close */}
      <button
        type="button"
        onClick={onClose}
        aria-label="ปิดบันทึกด่วน"
        className={cn('absolute left-1/2 -translate-x-1/2', PLUS_BUTTON_CLASS)}
        style={{ bottom: anchorBottom - CLOSE_SIZE / 2, width: CLOSE_SIZE, height: CLOSE_SIZE }}
      >
        <Plus aria-hidden className={cn(PLUS_ICON_CLASS, 'transition-transform duration-300 motion-reduce:transition-none', fanned && 'rotate-45')} />
      </button>

      {/* Amount pad, or every category, slides up over the wheel */}
      <section
        inert={stage === 'wheel'}
        aria-label={stage === 'all' ? 'หมวดหมู่ทั้งหมด' : 'จำนวนเงิน'}
        className={cn(
          'absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[28px] border-x-2 border-t-2 border-slate-200 bg-[var(--quest-background)] transition-transform duration-300 ease-out motion-reduce:transition-none dark:border-slate-800 dark:bg-slate-900',
          'lg:bottom-6 lg:w-[420px] lg:rounded-[28px] lg:border-2 lg:border-b-[6px]',
          stage === 'wheel' ? 'translate-y-[110%] lg:translate-y-[calc(100%+2rem)]' : 'translate-y-0'
        )}
      >
        <div className="flex items-center px-4 pb-1 pt-3">
          <span className="text-sm font-black text-slate-800 dark:text-white">{stage === 'all' ? 'หมวดหมู่ทั้งหมด' : 'จำนวนเงิน'}</span>
          <button
            type="button"
            onClick={() => setStage('wheel')}
            className="ml-auto rounded-xl px-2 py-1 text-xs font-bold text-sky-700 hover:bg-slate-100 dark:text-sky-300 dark:hover:bg-slate-800"
          >
            กลับวงล้อ
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดบันทึกด่วน"
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {stage === 'all' && (
          <div className="flex h-[60dvh] flex-col px-4 pb-4 lg:h-[420px]">
            <AllCategoriesList categories={all} onPick={pick} />
          </div>
        )}

        {stage === 'amount' && category && (
          <div className="space-y-3 px-4 pb-5">
            <AmountDisplay ref={amountRef} amount={amount} category={category} type={type} onChangeCategory={() => setStage('wheel')} />
            <DateChips date={date} onChange={setDate} onCalendarOpenChange={(o) => { calendarOpen.current = o }} />
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={category.name}
              aria-label="โน้ต (ไม่ใส่ก็ได้)"
              maxLength={200}
              className="h-10 w-full rounded-xl border-2 border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <NumberPad onPress={(k) => setAmount((cur) => pressAmountKey(cur, k))} />
            <button
              type="button"
              disabled={!canSave}
              onClick={save}
              className="h-13 w-full rounded-2xl border-2 border-b-[6px] border-[var(--quest-primary)] bg-[var(--quest-primary-container)] text-lg font-black text-white active:translate-y-[4px] active:border-b-2 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:translate-y-0"
            >
              บันทึก
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
