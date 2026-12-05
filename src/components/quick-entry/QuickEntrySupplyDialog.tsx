'use client'

/** "เพิ่มของใช้" after saving a Supply Expense: one Supply linked to it at a time. */
import { toast } from 'sonner'

import { SupplyForm } from '@/components/supplies/SupplyForm'
import { useQuickEntryStore } from '@/store/useQuickEntryStore'
import { useSupplyStore, type SupplyInput } from '@/store/useSupplyStore'

export function QuickEntrySupplyDialog() {
  const target = useQuickEntryStore((s) => s.supplyTarget)
  const setTarget = useQuickEntryStore((s) => s.setSupplyTarget)
  const history = useSupplyStore((s) => s.items)

  function save(input: SupplyInput) {
    if (!target) return
    setTarget(null)
    try {
      target.offer.add(input)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'เพิ่มของใช้ไม่สำเร็จ')
      return
    }
    // The confirmation again: it offers the next Supply of the same expense.
    target.confirm(input.name)
  }

  /** Closed without adding: bring the confirmation back so "เลิกทำ" is not lost. */
  function skip() {
    setTarget(null)
    target?.confirm()
  }

  return (
    <SupplyForm
      open={!!target}
      onOpenChange={(open) => !open && skip()}
      editing={null}
      history={history}
      initial={target?.initial}
      onSubmit={save}
    />
  )
}
