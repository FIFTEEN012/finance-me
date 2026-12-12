'use client'

/** "ถ่ายสลิป/ใบเสร็จ": reads the chosen photo with Gemini and shows its Slip Draft. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FOOD_PHOTO_TYPES } from '@/lib/foodPhotoClient'
import { quickEntryAmount, type QuickEntryType } from '@/lib/quickEntry'
import { saveQuickEntry } from '@/lib/saveQuickEntry'
import { alreadyRecorded, MAX_SLIP_NAME, type SlipReading } from '@/lib/slipPhoto'
import { readSlipPhoto } from '@/lib/slipPhotoClient'
import { cn } from '@/lib/utils'
import { useCategoryStore } from '@/store/useCategoryStore'
import { useQuickEntryStore, type SlipTarget } from '@/store/useQuickEntryStore'
import { useTransactionStore } from '@/store/useTransactionStore'
import { DateChips } from './QuickEntryParts'
import { showQuickEntryToast } from './quickEntryToast'

const todayKey = () => format(new Date(), 'yyyy-MM-dd')

export function SlipPhotoDialog() {
  const target = useQuickEntryStore((s) => s.slip)
  const setSlip = useQuickEntryStore((s) => s.setSlip)
  // A new photo starts a new reading.
  const reading = useMemo(() => (target ? { target, key: crypto.randomUUID() } : null), [target])
  const close = () => setSlip(null)

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>สลิป / ใบเสร็จ</DialogTitle>
        </DialogHeader>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          รูปทั้งใบจะถูกส่งไปยัง Google Gemini เพื่ออ่านเท่านั้น แอปไม่เก็บรูปและไม่บันทึกเลขบัญชี
        </p>
        {reading && <SlipReader key={reading.key} target={reading.target} onPick={setSlip} onDone={close} />}
      </DialogContent>
    </Dialog>
  )
}

function SlipReader({ target, onPick, onDone }: { target: SlipTarget; onPick: (target: SlipTarget) => void; onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<{ slip: SlipReading } | { error: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const categories = useCategoryStore.getState().categories
      .filter((c) => c.type === target.type)
      .map(({ id, name }) => ({ id, name }))
    readSlipPhoto(target.file, { categories, today: todayKey() }, controller.signal).then(
      (slip) => {
        if (!controller.signal.aborted) setResult({ slip })
      },
      (cause) => {
        if (!controller.signal.aborted) setResult({ error: cause instanceof Error ? cause.message : 'อ่านรูปไม่สำเร็จ' })
      }
    )
    return () => controller.abort()
  }, [target])

  if (!result) {
    return (
      <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-slate-600 dark:text-slate-300">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Gemini กำลังอ่านรูป...
      </p>
    )
  }
  if ('slip' in result && (result.slip.amount !== null || result.slip.name)) {
    return <SlipDraft slip={result.slip} openedFrom={target.type} onDone={onDone} />
  }

  return (
    <div className="space-y-2">
      {'error' in result ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {result.error}
        </p>
      ) : (
        <p role="status" className="py-4 text-center text-sm text-slate-600 dark:text-slate-300">อ่านสลิปหรือใบเสร็จจากรูปนี้ไม่ได้</p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={FOOD_PHOTO_TYPES.join(',')}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onPick({ file, type: target.type })
        }}
      />
      <Button type="button" variant="outline" className="w-full" onClick={() => inputRef.current?.click()}>
        เลือกรูปใหม่
      </Button>
    </div>
  )
}

const TYPES: { value: QuickEntryType; label: string }[] = [
  { value: 'EXPENSE', label: 'รายจ่าย' },
  { value: 'INCOME', label: 'รายรับ' },
]

/** Slip Draft (GLOSSARY): nothing is saved until the user presses บันทึก. */
function SlipDraft({ slip, openedFrom, onDone }: { slip: SlipReading; openedFrom: QuickEntryType; onDone: () => void }) {
  const categories = useCategoryStore((s) => s.categories)
  const transactions = useTransactionStore((s) => s.transactions)
  const [type, setType] = useState(openedFrom)
  const [amount, setAmount] = useState(slip.amount === null ? '' : String(slip.amount))
  const [date, setDate] = useState(() => slip.date ?? todayKey())
  const [name, setName] = useState(slip.name)
  const [categoryId, setCategoryId] = useState(slip.categoryId ?? '')
  const saving = useRef(false)

  const choices = categories.filter((c) => c.type === type)
  const category = choices.find((c) => c.id === categoryId) ?? null
  const value = quickEntryAmount(amount)
  const duplicate =
    value !== null &&
    alreadyRecorded(transactions, { amount: value, date, description: name.trim() || category?.name || '' })

  function confirm() {
    if (saving.current) return
    saving.current = true
    try {
      const saved = saveQuickEntry({ type, category, amount, date, note: name })
      onDone()
      showQuickEntryToast(saved.message, saved, category?.name)
    } catch (error) {
      saving.current = false
      toast.error(error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ')
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="ประเภทรายการ">
        {TYPES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={type === option.value}
            onClick={() => setType(option.value)}
            className={cn(
              'rounded-full border-2 py-1.5 text-sm font-black',
              type === option.value
                ? 'border-sky-600 bg-sky-500 text-white'
                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">จำนวนเงิน (บาท)</span>
        <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0" className="text-lg font-black" />
      </label>
      <div className="space-y-1">
        <DateChips date={date} onChange={setDate} />
        {!slip.date && <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">อ่านวันที่ไม่ได้ ใส่วันนี้ไว้ให้ก่อน</p>}
      </div>
      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">ร้านค้า / คู่โอน</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_SLIP_NAME} />
      </label>
      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">หมวด</span>
        <select
          value={category?.id ?? ''}
          onChange={(e) => setCategoryId(e.target.value)}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">เลือกหมวด</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      {duplicate && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          มีรายการยอด วันที่ และชื่อเดียวกันอยู่แล้ว ตรวจว่าไม่ได้บันทึกสลิปซ้ำ
        </p>
      )}
      <Button type="button" className="w-full" disabled={!category || value === null} onClick={confirm}>
        บันทึก
      </Button>
    </div>
  )
}
