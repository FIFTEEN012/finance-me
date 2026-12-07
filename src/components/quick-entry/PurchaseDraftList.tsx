'use client'

/** Purchase Draft (GLOSSARY): the rows read from a photo, for the user to check before saving. */
import { useRef, useState } from 'react'
import { format } from 'date-fns'
import { Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { editRow, purchaseRows, renameRow, rowAmount, rowError, type FillContext, type PurchaseRow } from '@/lib/purchaseDraft'
import { MAX_PURCHASE_NAME, type PurchasePhotoItem } from '@/lib/purchasePhoto'
import { savePurchase } from '@/lib/savePurchase'
import { cn, formatCurrency } from '@/lib/utils'
import { useCategoryStore } from '@/store/useCategoryStore'
import { useRememberedItemStore } from '@/store/useRememberedItemStore'
import { useSupplyCategoryStore } from '@/store/useSupplyCategoryStore'
import { showUndoToast } from './quickEntryToast'
import { DateChips } from './QuickEntryParts'

export function PurchaseDraftList({ items, onDone }: { items: PurchasePhotoItem[]; onDone: () => void }) {
  const categories = useCategoryStore((s) => s.categories)
  const remembered = useRememberedItemStore((s) => s.items)
  const supplyCategoryIds = useSupplyCategoryStore((s) => s.markedIds)
  const ctx: FillContext = { remembered, categories, supplyCategoryIds }
  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE')

  const [rows, setRows] = useState(() => purchaseRows(items, ctx))
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [showErrors, setShowErrors] = useState(false)
  const saving = useRef(false)

  const replace = (next: PurchaseRow) => setRows((current) => current.map((row) => (row.key === next.key ? next : row)))
  const chosen = rows.filter((row) => row.included)
  const total = chosen.reduce((sum, row) => sum + (rowAmount(row) ?? 0), 0)

  function confirm() {
    if (saving.current) return
    if (chosen.some((row) => rowError(row, categories))) {
      setShowErrors(true)
      return
    }
    saving.current = true
    try {
      const saved = savePurchase(rows, date, categories)
      onDone()
      showUndoToast(saved.message, saved.undo)
    } catch (error) {
      saving.current = false
      toast.error(error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ')
    }
  }

  return (
    <div className="space-y-3">
      <DateChips date={date} onChange={setDate} />
      <ul className="space-y-2">
        {rows.map((row, index) => {
          const label = row.name.trim() || `รายการที่ ${index + 1}`
          const error = showErrors && row.included ? rowError(row, categories) : null
          return (
            <li
              key={row.key}
              className={cn(
                'space-y-2 rounded-2xl border-2 p-3',
                error ? 'border-red-300 dark:border-red-800' : 'border-slate-200 dark:border-slate-700',
                !row.included && 'opacity-50'
              )}
            >
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={row.included}
                  onChange={(e) => replace(editRow(row, { included: e.target.checked }, ctx))}
                  aria-label={`บันทึก ${label}`}
                  className="size-5 shrink-0 accent-sky-600"
                />
                <Input
                  value={row.name}
                  onChange={(e) => replace(renameRow(row, e.target.value, ctx))}
                  maxLength={MAX_PURCHASE_NAME}
                  aria-label={`ชื่อสินค้า รายการที่ ${index + 1}`}
                  className="min-w-0 flex-1"
                />
              </div>
              {row.confidence === 'low' && (
                <p className="w-fit rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800 dark:bg-red-950 dark:text-red-200">
                  มั่นใจต่ำ ตรวจชื่อและจำนวน
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">จำนวน</span>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700">
                    <Button type="button" variant="ghost" size="icon" aria-label={`ลดจำนวน ${label}`} disabled={row.quantity <= 1} onClick={() => replace(editRow(row, { quantity: row.quantity - 1 }, ctx))}>
                      <Minus className="size-4" aria-hidden />
                    </Button>
                    <span className="text-sm font-black" aria-live="polite">{row.quantity}</span>
                    <Button type="button" variant="ghost" size="icon" aria-label={`เพิ่มจำนวน ${label}`} disabled={row.quantity >= 99} onClick={() => replace(editRow(row, { quantity: row.quantity + 1 }, ctx))}>
                      <Plus className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">ราคาต่อชิ้น (บาท)</span>
                  <Input
                    value={row.unitPrice}
                    onChange={(e) => replace(editRow(row, { unitPrice: e.target.value }, ctx))}
                    inputMode="decimal"
                    placeholder="0"
                  />
                </label>
              </div>
              <select
                value={row.categoryId}
                onChange={(e) => replace(editRow(row, { categoryId: e.target.value }, ctx))}
                aria-label={`หมวดของ ${label}`}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">เลือกหมวด</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={row.trackSupply}
                  onChange={(e) => replace(editRow(row, { trackSupply: e.target.checked }, ctx))}
                  className="size-4 accent-sky-600"
                />
                ติดตามเป็นของใช้
              </label>
              {error && <p role="alert" className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
            </li>
          )
        })}
      </ul>
      <p className="text-right text-sm font-black">รวม {formatCurrency(total)}</p>
      <Button type="button" className="w-full" disabled={chosen.length === 0} onClick={confirm}>
        ยืนยัน {chosen.length} รายการ
      </Button>
    </div>
  )
}
