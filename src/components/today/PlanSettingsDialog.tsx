'use client'

import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MAIN_MEALS } from '@/lib/mealRules'
import { MEALS } from '@/lib/nutrition'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import type { Dish, DishSource, DishTag } from '@/types'
import { Chip, TAG_LABELS } from './chips'
import { DishDialog } from './DishDialog'

const PREFERENCES: { value: DishSource | 'any'; label: string }[] = [
  { value: 'any', label: 'แบบไหนก็ได้' },
  { value: 'bought', label: 'ซื้อ' },
  { value: 'home', label: 'ทำเอง' },
]

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** What the Daily Plan may suggest: tags to avoid, bought or home-cooked, and the user's own Dishes. */
export function PlanSettingsDialog({ open, onOpenChange }: Props) {
  const { settings, setSettings, dishes, deleteDish, addDish } = useDailyPlanStore()
  const [editing, setEditing] = useState<Dish | 'new' | null>(null)

  const toggleAvoid = (tag: DishTag) =>
    setSettings({
      ...settings,
      avoid: settings.avoid.includes(tag) ? settings.avoid.filter((t) => t !== tag) : [...settings.avoid, tag],
    })

  const remove = ({ id, ...input }: Dish) => {
    deleteDish(id)
    toast.success(`ลบ ${input.name} แล้ว`, { action: { label: 'ยกเลิก', onClick: () => addDish(input) } })
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>ตั้งค่าแผน</DialogTitle>
          </DialogHeader>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">ไม่เอาเมนูที่มี</legend>
            <div className="flex flex-wrap gap-2">
              {TAG_LABELS.map((tag) => (
                <Chip key={tag.value} pressed={settings.avoid.includes(tag.value)} onClick={() => toggleAvoid(tag.value)}>
                  {tag.label}
                </Chip>
              ))}
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-300">
              ป้ายส่วนประกอบไม่ใช่การรับประกัน โดยเฉพาะอาหารซื้อ ผู้ที่แพ้อาหารต้องตรวจเอง
            </p>
          </fieldset>

          {MAIN_MEALS.map((meal) => (
            <fieldset key={meal} className="space-y-1">
              <legend className="text-sm font-bold">{MEALS.find((m) => m.value === meal)!.label}</legend>
              <div className="flex flex-wrap gap-2">
                {PREFERENCES.map((option) => (
                  <Chip
                    key={option.value}
                    pressed={settings.preference[meal] === option.value}
                    onClick={() => setSettings({ ...settings, preference: { ...settings.preference, [meal]: option.value } })}
                  >
                    {option.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
          ))}

          <section className="space-y-2" aria-label="เมนูของฉัน">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">เมนูของฉัน</h3>
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setEditing('new')}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> เพิ่มเมนู
              </Button>
            </div>
            {dishes.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">เพิ่มเมนูที่กินประจำ แอปจะนำมาจัดแผนด้วย</p>
            )}
            <ul className="space-y-1">
              {dishes.map((dish) => (
                <li key={dish.id} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 break-words">{dish.name}</span>
                  <span className="num shrink-0 tabular-nums text-slate-500 dark:text-slate-400">
                    {Math.round(dish.kcal).toLocaleString('th-TH')} kcal
                  </span>
                  <Button type="button" variant="ghost" size="icon" aria-label={`แก้ไข ${dish.name}`} onClick={() => setEditing(dish)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`ลบ ${dish.name}`} onClick={() => remove(dish)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </DialogContent>
      </Dialog>
      <DishDialog editing={editing} onClose={() => setEditing(null)} />
    </>
  )
}
