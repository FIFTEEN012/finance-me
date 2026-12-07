'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { dishFromForm, type DishFormValues } from '@/lib/dishForm'
import { MEALS } from '@/lib/nutrition'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import type { Dish } from '@/types'
import { Chip, TAG_LABELS } from './chips'

interface Props {
  /** The Dish being edited, 'new' for a new one, or null while closed. */
  editing: Dish | 'new' | null
  onClose: () => void
}

const values = (dish: Dish | 'new'): DishFormValues =>
  dish === 'new'
    ? { name: '', meals: [], source: 'bought', kcal: '', proteinG: '', carbsG: '', fatG: '', tags: [] }
    : {
        name: dish.name, meals: dish.meals, source: dish.source, tags: dish.tags,
        kcal: String(dish.kcal), proteinG: String(dish.proteinG), carbsG: String(dish.carbsG), fatG: String(dish.fatG),
      }

const toggle = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

const NUMBERS = [
  { key: 'kcal', label: 'แคลอรี่ (kcal)' },
  { key: 'proteinG', label: 'โปรตีน (ก.)' },
  { key: 'carbsG', label: 'คาร์บ (ก.)' },
  { key: 'fatG', label: 'ไขมัน (ก.)' },
] as const

function DishForm({ editing, onClose }: { editing: Dish | 'new'; onClose: () => void }) {
  const addDish = useDailyPlanStore((s) => s.addDish)
  const updateDish = useDailyPlanStore((s) => s.updateDish)
  const [form, setForm] = useState(() => values(editing))
  const [error, setError] = useState('')
  const set = (patch: Partial<DishFormValues>) => setForm((current) => ({ ...current, ...patch }))

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        const result = dishFromForm(form)
        if ('error' in result) return setError(result.error)
        if (editing === 'new') addDish(result.dish)
        else updateDish(editing.id, result.dish)
        onClose()
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="dish-name">ชื่อเมนู</Label>
        <Input id="dish-name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">มื้อที่เหมาะ</legend>
        <div className="flex flex-wrap gap-2">
          {MEALS.map((meal) => (
            <Chip key={meal.value} pressed={form.meals.includes(meal.value)} onClick={() => set({ meals: toggle(form.meals, meal.value) })}>
              {meal.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">ได้มาอย่างไร</legend>
        <div className="flex flex-wrap gap-2">
          <Chip pressed={form.source === 'bought'} onClick={() => set({ source: 'bought' })}>ซื้อ</Chip>
          <Chip pressed={form.source === 'home'} onClick={() => set({ source: 'home' })}>ทำเอง</Chip>
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        {NUMBERS.map((field) => (
          <div key={field.key} className="space-y-1">
            <Label htmlFor={`dish-${field.key}`}>{field.label}</Label>
            <Input
              id={`dish-${field.key}`}
              inputMode="decimal"
              value={form[field.key]}
              onChange={(e) => set({ [field.key]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">มีส่วนประกอบเหล่านี้</legend>
        <div className="flex flex-wrap gap-2">
          {TAG_LABELS.map((tag) => (
            <Chip key={tag.value} pressed={form.tags.includes(tag.value)} onClick={() => set({ tags: toggle(form.tags, tag.value) })}>
              {tag.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <Button type="submit" className="w-full">บันทึกเมนู</Button>
    </form>
  )
}

export function DishDialog({ editing, onClose }: Props) {
  return (
    <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing === 'new' ? 'เพิ่มเมนูของฉัน' : 'แก้ไขเมนู'}</DialogTitle>
        </DialogHeader>
        {editing !== null && <DishForm editing={editing} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}
