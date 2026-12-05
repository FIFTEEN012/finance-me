/**
 * Quick Entry (see GLOSSARY): the pure rules behind the wheel, the amount pad
 * and the transaction it saves. The UI lives in src/components/quick-entry.
 */

import { format, subDays } from 'date-fns'
import type { Category, Transaction } from '@/types'
import { CLOSE_SIZE } from './quickEntryPlus'

/** How many categories the wheel shows before "ทั้งหมด…". */
export const WHEEL_CATEGORY_COUNT = 8

/** Usage is counted over this many days back from today. */
const USAGE_WINDOW_DAYS = 30

/**
 * The (at most 8) categories of `type` the wheel shows: ordered by how many of
 * the user's transactions dated in the last 30 days up to today (future-dated
 * ones don't count); ties (and categories
 * never used) keep the category list order.
 */
export function mostUsedCategories(
  categories: Category[],
  transactions: Transaction[],
  type: Category['type'],
  today: Date,
): Category[] {
  const since = format(subDays(today, USAGE_WINDOW_DAYS), 'yyyy-MM-dd')
  const until = format(today, 'yyyy-MM-dd')
  const counts = new Map<string, number>()
  for (const t of transactions) {
    const day = t.date.slice(0, 10)
    if (t.type !== type || day < since || day > until) continue
    counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1)
  }
  return categories
    .filter((c) => c.type === type)
    .map((c, i) => ({ c, i, n: counts.get(c.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, WHEEL_CATEGORY_COUNT)
    .map((x) => x.c)
}

/** A key of the Quick Entry number pad: a digit, '.', or 'back'. */
export type AmountKey = string

/** The amount being typed after pressing `key`. */
export function pressAmountKey(current: string, key: AmountKey): string {
  if (key === 'back') return current.slice(0, -1)
  if (key === '.') {
    if (current.includes('.')) return current
    return current === '' ? '0.' : current + '.'
  }
  if (!/^\d$/.test(key)) return current
  const [whole, decimals] = current.split('.')
  if (decimals !== undefined) return decimals.length >= 2 ? current : current + key
  if (whole === '0') return key
  if (whole.length >= MAX_WHOLE_DIGITS) return current
  return current + key
}

/** Up to 999,999,999 — more than anyone records in one tap. */
const MAX_WHOLE_DIGITS = 9

/** Quick Entry records expenses and income only (no transfers). */
export type QuickEntryType = 'EXPENSE' | 'INCOME'

/** The Quick Entry toggle: the two money wheels and the Health Tab. */
export type QuickEntryTab = QuickEntryType | 'HEALTH'

/** The Health Tab's wheel, in order (see GLOSSARY): keys 1–5 pick by position. */
export const HEALTH_ITEMS = [
  { id: 'food', label: 'อาหาร แคลอรี่' },
  { id: 'water', label: 'น้ำ' },
  { id: 'workout', label: 'ออกกำลังกาย' },
  { id: 'moves', label: 'ท่าออกกำลังกาย' },
  { id: 'supply', label: 'ของใช้' },
] as const

export type HealthItemId = (typeof HEALTH_ITEMS)[number]['id']

/** Health Tab items that open a form; the Move library item navigates instead. */
export type HealthFormId = Exclude<HealthItemId, 'moves'>

/** What the user has chosen in Quick Entry so far. */
export interface QuickEntryDraft {
  type: QuickEntryType
  category: Category | null
  /** As typed on the pad, e.g. "85.5". */
  amount: string
  /** yyyy-MM-dd */
  date: string
  note: string
}

/** The typed amount as a number, or null unless it is above 0. */
export function quickEntryAmount(amount: string): number | null {
  const value = Number(amount)
  return Number.isFinite(value) && value > 0 ? value : null
}

/**
 * The transaction a Quick Entry saves, or null until a category and an amount
 * above 0 are chosen. The description is the note, or the category's name.
 */
export function buildQuickEntryTransaction(draft: QuickEntryDraft): Omit<Transaction, 'id' | 'createdAt'> | null {
  const amount = quickEntryAmount(draft.amount)
  if (!draft.category || amount === null) return null
  return {
    type: draft.type,
    categoryId: draft.category.id,
    amount,
    date: draft.date,
    description: draft.note.trim() || draft.category.name,
  }
}

export interface WheelScreen {
  /** How many items fan out (the categories plus "ทั้งหมด…"). */
  count: number
  /** Viewport size in px. */
  width: number
  height: number
  /** Distance from the bottom of the viewport to the centre of the + button. */
  anchorBottom: number
}

/** How an item is drawn: a category badge over a label of up to two lines. */
export interface WheelItemSize {
  width: number
  height: number
  /** Side of the square badge (px). */
  badge: number
  label: { fontSize: number; lineHeight: number }
}

export interface WheelLayout {
  /** Item centres relative to the + centre: dx to the right, dy upwards (px). */
  items: { dx: number; dy: number }[]
  itemWidth: number
  itemHeight: number
  badge: number
  label: WheelItemSize['label']
  /** Height of the arc above the + centre. */
  arcHeight: number
  /** The Quick Entry tab toggle above the arc. `bottom` is from the bottom of the viewport (px). */
  controls: { bottom: number; height: number }
}

/**
 * Item sizes, preferred first. Labels wrap at Thai word boundaries, so each is
 * wide enough for a 12-character word on one line (bold Thai is under 0.6em a
 * character): 80 ≥ 12 × 0.6 × 11 and 72 ≥ 12 × 0.6 × 10.
 */
const ITEM_SIZES: WheelItemSize[] = [
  { width: 80, height: 76, badge: 44, label: { fontSize: 11, lineHeight: 14 } },
  { width: 72, height: 60, badge: 32, label: { fontSize: 10, lineHeight: 12 } },
]
/** Space between badge and label (px). */
export const WHEEL_LABEL_GAP = 4
/** Room kept between an item and the side of the screen. */
const EDGE = 12
const GAP = 4
const MAX_HALF_WIDTH = 230
/** Height of the type toggle above the arc. */
const CONTROLS_HEIGHT = 44
/** Space between the arc and the controls, and above the controls. */
const ARC_TO_CONTROLS = 12
const TOP_MARGIN = 8

/**
 * The arc is a superellipse (|x/a|^n + |y/b|^n = 1): rounder than a rectangle
 * but squarer than a half circle, so 9 labelled items fit side by side on a
 * 360px-wide phone without the outer ones touching the screen edge.
 */
const SHAPE = 3
const SAMPLES = 720

function arcPoints(count: number, rx: number, ry: number): { dx: number; dy: number }[] {
  const path: [number, number][] = []
  const length = [0]
  for (let i = 0; i <= SAMPLES; i++) {
    const t = Math.PI - (Math.PI * i) / SAMPLES
    const c = Math.cos(t)
    const s = Math.sin(t)
    path.push([rx * Math.sign(c) * Math.abs(c) ** (2 / SHAPE), ry * Math.abs(s) ** (2 / SHAPE)])
    if (i > 0) length.push(length[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
  }
  // Spread the items evenly along the arc, left to right.
  const total = length[SAMPLES]
  const out: { dx: number; dy: number }[] = []
  let j = 0
  for (let k = 0; k < count; k++) {
    const at = count > 1 ? (total * k) / (count - 1) : total / 2
    while (j < SAMPLES - 1 && length[j + 1] < at) j++
    const span = length[j + 1] - length[j]
    const f = span > 0 ? Math.min(1, Math.max(0, (at - length[j]) / span)) : 0
    out.push({
      dx: path[j][0] + (path[j + 1][0] - path[j][0]) * f,
      dy: path[j][1] + (path[j + 1][1] - path[j][1]) * f,
    })
  }
  return out
}

function overlapFree(items: { dx: number; dy: number }[], size: WheelItemSize): boolean {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (
        Math.abs(items[i].dx - items[j].dx) < size.width + GAP &&
        Math.abs(items[i].dy - items[j].dy) < size.height + GAP
      ) return false
    }
  }
  return true
}

/** The lowest overlap-free arc for this item size, no taller than maxRy; null if none. */
function fitArc(count: number, rx: number, maxRy: number, size: WheelItemSize) {
  let ry = Math.min(Math.round(rx * 0.6), Math.floor(maxRy))
  if (ry <= 0) return null
  let items = arcPoints(count, rx, ry)
  while (!overlapFree(items, size)) {
    if (ry + 2 > maxRy) return null
    ry += 2
    items = arcPoints(count, rx, ry)
  }
  return { items, ry }
}

/** Rows start above the × (half its height) plus a gap. */
const PLUS_CLEARANCE = CLOSE_SIZE / 2 + 8

/**
 * The compact fallback: rows above the +, filled left to right from the top
 * row, each as full as the width allows and centred. Null if too tall.
 */
function fitRows(count: number, width: number, maxTopRowDy: number, size: WheelItemSize) {
  const perRowMax = Math.max(1, Math.floor((width - 2 * EDGE + GAP) / (size.width + GAP)))
  const rows = Math.ceil(count / perRowMax)
  const perRow = Math.ceil(count / rows)
  const firstDy = PLUS_CLEARANCE + size.height / 2
  const ry = firstDy + (rows - 1) * (size.height + GAP)
  if (ry > maxTopRowDy) return null
  const items: { dx: number; dy: number }[] = []
  for (let k = 0; k < count; k++) {
    const row = Math.floor(k / perRow)
    const inRow = Math.min(perRow, count - row * perRow)
    const col = k - row * perRow
    items.push({ dx: (col - (inRow - 1) / 2) * (size.width + GAP), dy: ry - row * (size.height + GAP) })
  }
  return { items, ry }
}

/**
 * Where the wheel's items sit around the + button. The arc is as wide as the
 * screen allows (every item stays fully on screen) and only as tall as it must
 * be for no two items to overlap, with the controls above it still on screen.
 * On short screens (landscape phones) the items get smaller, then they sit in
 * rows above the + instead of an arc.
 */
export function wheelLayout({ count, width, height, anchorBottom }: WheelScreen): WheelLayout {
  const room = height - anchorBottom - TOP_MARGIN - ARC_TO_CONTROLS
  const build = (size: WheelItemSize, items: { dx: number; dy: number }[], ry: number): WheelLayout => {
    const arcHeight = ry + size.height / 2
    return {
      items,
      itemWidth: size.width,
      itemHeight: size.height,
      badge: size.badge,
      label: size.label,
      arcHeight,
      controls: { bottom: anchorBottom + arcHeight + ARC_TO_CONTROLS, height: CONTROLS_HEIGHT },
    }
  }
  const maxRy = (size: WheelItemSize) => room - CONTROLS_HEIGHT - size.height / 2
  for (const size of ITEM_SIZES) {
    const rx = Math.max(size.width, Math.min(MAX_HALF_WIDTH, width / 2 - EDGE - size.width / 2))
    const fit = fitArc(count, rx, maxRy(size), size)
    if (fit) return build(size, fit.items, fit.ry)
  }
  const compact = ITEM_SIZES[ITEM_SIZES.length - 1]
  for (const size of ITEM_SIZES) {
    const fit = fitRows(count, width, maxRy(size), size)
    if (fit) return build(size, fit.items, fit.ry)
  }
  const rows = fitRows(count, width, Infinity, compact)!
  return build(compact, rows.items, rows.ry)
}

/** A key press, as the Quick Entry shortcuts see it. */
export interface KeyPress {
  key: string
  /** Focus is in an input, textarea, select or contenteditable. */
  typing: boolean
  /** Ctrl, Meta or Alt is held. */
  modifier: boolean
}

/** N opens Quick Entry, unless the user is typing or another dialog is open. */
export function opensQuickEntry(press: KeyPress & { dialogOpen: boolean }): boolean {
  return (press.key === 'n' || press.key === 'N') && !press.typing && !press.modifier && !press.dialogOpen
}

export type QuickEntryStage = 'wheel' | 'all' | 'amount'

export type QuickEntryKeyAction =
  | { kind: 'close' }
  | { kind: 'back' }
  | { kind: 'pick'; index: number }
  | { kind: 'press'; key: AmountKey }
  | { kind: 'save' }

/** What a key does while Quick Entry is open (null: leave it to the browser). */
export function quickEntryKeyAction(press: KeyPress & { stage: QuickEntryStage }): QuickEntryKeyAction | null {
  const { stage, key, typing, modifier } = press
  if (key === 'Escape') return stage === 'all' ? { kind: 'back' } : { kind: 'close' }
  if (stage === 'amount' && key === 'Enter') return { kind: 'save' }
  if (typing || modifier) return null
  if (stage === 'wheel' && /^[1-8]$/.test(key)) return { kind: 'pick', index: Number(key) - 1 }
  if (stage === 'amount') {
    if (/^\d$/.test(key) || key === '.') return { kind: 'press', key }
    if (key === 'Backspace') return { kind: 'press', key: 'back' }
  }
  return null
}
