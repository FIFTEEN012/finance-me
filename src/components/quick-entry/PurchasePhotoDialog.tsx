'use client'

/** "ถ่ายของที่ซื้อ": reads the chosen photo with Gemini and shows its Purchase Draft. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FOOD_PHOTO_TYPES } from '@/lib/foodPhotoClient'
import type { PurchasePhotoItem } from '@/lib/purchasePhoto'
import { readPurchasePhoto, rememberedNames } from '@/lib/purchasePhotoClient'
import { useCategoryStore } from '@/store/useCategoryStore'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'
import { useRememberedItemStore } from '@/store/useRememberedItemStore'
import { PurchaseDraftList } from './PurchaseDraftList'

export function PurchasePhotoDialog() {
  const file = useQuickEntryStore((s) => s.purchaseFile)
  const setFile = useQuickEntryStore((s) => s.setPurchaseFile)
  // A new photo starts a new reading.
  const reading = useMemo(() => (file ? { file, key: crypto.randomUUID() } : null), [file])
  const close = () => setFile(null)

  return (
    <Dialog open={!!file} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>ของที่ซื้อ</DialogTitle>
        </DialogHeader>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          รูปจะถูกส่งไปยัง Google Gemini เพื่อวิเคราะห์เท่านั้น และไม่ถูกเก็บไว้
        </p>
        {reading && <PurchaseReading key={reading.key} file={reading.file} onPick={setFile} onDone={close} />}
      </DialogContent>
    </Dialog>
  )
}

function PurchaseReading({ file, onPick, onDone }: { file: File; onPick: (file: File) => void; onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<{ items: PurchasePhotoItem[] } | { error: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const categories = useCategoryStore.getState().categories
      .filter((c) => c.type === 'EXPENSE')
      .map(({ id, name }) => ({ id, name }))
    const names = rememberedNames(useRememberedItemStore.getState().items)
    readPurchasePhoto(file, { names, categories }, controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setResult({ items })
      },
      (cause) => {
        if (!controller.signal.aborted) setResult({ error: cause instanceof Error ? cause.message : 'อ่านรูปไม่สำเร็จ' })
      }
    )
    return () => controller.abort()
  }, [file])

  if (!result) {
    return (
      <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-slate-600 dark:text-slate-300">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Gemini กำลังดูรูป...
      </p>
    )
  }
  if ('items' in result && result.items.length > 0) return <PurchaseDraftList items={result.items} onDone={onDone} />

  return (
    <div className="space-y-2">
      {'error' in result ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {result.error}
        </p>
      ) : (
        <p role="status" className="py-4 text-center text-sm text-slate-600 dark:text-slate-300">ไม่พบของที่ซื้อในรูปนี้</p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={FOOD_PHOTO_TYPES.join(',')}
        className="hidden"
        onChange={(e) => {
          const next = e.target.files?.[0]
          if (next) onPick(next)
        }}
      />
      <Button type="button" variant="outline" className="w-full" onClick={() => inputRef.current?.click()}>
        เลือกรูปใหม่
      </Button>
    </div>
  )
}
