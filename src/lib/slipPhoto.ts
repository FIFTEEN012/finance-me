/** What was read from a photo of a transfer slip or receipt. A field is empty when it could not be read. */
export interface SlipReading {
  amount: number | null
  /** yyyy-MM-dd */
  date: string | null
  /** Shop or transfer counterparty. */
  name: string
  categoryId: string | null
}

export const MAX_SLIP_NAME = 80
const MAX_SLIP_AMOUNT = 100_000_000

function amountFrom(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const satang = Math.round(value * 100) / 100
  return satang > 0 && satang <= MAX_SLIP_AMOUNT ? satang : null
}

function dateFrom(value: unknown, today?: string): string | null {
  const match = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (!match) return null
  // Thai slips print the Buddhist year.
  const year = Number(match[1]) > 2400 ? Number(match[1]) - 543 : Number(match[1])
  const key = `${year}-${match[2]}-${match[3]}`
  const time = Date.parse(`${key}T00:00:00Z`)
  // An impossible day (30 February) does not survive the round trip.
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== key) return null
  return today && key > today ? null : key
}

/** Six or more digits or mask characters, possibly split by dashes or spaces. */
const NUMBER_RUN = /(?:[\dxX*•][- ]?){5,}[\dxX*•]/g

/** Account, phone and masked numbers are never recorded. */
function nameFrom(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(NUMBER_RUN, (run) => (run.replace(/\D/g, '').length >= 3 ? ' ' : run))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SLIP_NAME)
}

/** The usable fields of an untrusted reply. `today` (yyyy-MM-dd) also drops dates after it. */
export function slipFrom(raw: unknown, today?: string): SlipReading {
  const { amount, date, name, categoryId } = (raw ?? {}) as Record<string, unknown>
  return {
    amount: amountFrom(amount),
    date: dateFrom(date, today),
    name: nameFrom(name),
    categoryId: typeof categoryId === 'string' && categoryId ? categoryId : null,
  }
}

type Entry = { amount: number; date: string; description: string }

/** A transaction with the same amount, date and name exists, so this slip may already be recorded. */
export function alreadyRecorded(transactions: Entry[], entry: Entry): boolean {
  const key = (e: Entry) => `${Math.round(e.amount * 100)}|${e.date}|${e.description.trim().toLowerCase()}`
  const wanted = key(entry)
  return transactions.some((t) => key(t) === wanted)
}
