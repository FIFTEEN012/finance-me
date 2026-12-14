'use client'

import { useState, type FormEvent } from 'react'
import { Loader2, Refrigerator } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Chip } from '@/components/today/chips'
import { MAX_INGREDIENT_TEXT, mealKcal, type FridgeDish, type FridgeRequest } from '@/lib/fridgeDishes'
import { MEALS, mealForHour } from '@/lib/nutrition'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import { useNutritionStore } from '@/store/useNutritionStore'

const AIMS: { value: FridgeRequest['aim']; label: string }[] = [
  { value: 'lose', label: 'ลดน้ำหนัก' },
  { value: 'exercise', label: 'ออกกำลังกาย (เน้นโปรตีน)' },
]

/** Asks AI what to cook from what the user has; recording a dish makes a Food Entry on `date`. */
export function FridgeDishes({ date }: { date: string }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button type="button" variant="outline" className="w-full gap-1.5" onClick={() => setOpen(true)}>
        <Refrigerator className="w-4 h-4" /> มีอะไรในตู้เย็น ทำอะไรดี
      </Button>
      {/* Stays mounted so what was typed and suggested survives closing the dialog. */}
      <FridgeDialog date={date} open={open} onOpenChange={setOpen} />
    </>
  )
}

function FridgeDialog({ date, open, onOpenChange }: { date: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const profileGoal = useNutritionStore((s) => s.profile?.goal)
  const calorieGoal = useNutritionStore((s) => s.calorieGoal)
  const avoid = useDailyPlanStore((s) => s.settings.avoid)
  const [ingredients, setIngredients] = useState('')
  const [chosenAim, setAim] = useState<FridgeRequest['aim'] | null>(null)
  const [meal, setMeal] = useState(() => mealForHour(new Date().getHours()))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dishes, setDishes] = useState<FridgeDish[]>([])
  const aim = chosenAim ?? (profileGoal === 'lose' ? 'lose' : 'exercise')

  const ask = async (event: FormEvent) => {
    event.preventDefault()
    if (!ingredients.trim() || loading) return
    setLoading(true)
    setError('')
    setDishes([])
    const request: FridgeRequest = { ingredients, aim, meal, kcal: mealKcal(calorieGoal, meal), avoid }
    try {
      const response = await fetch('/api/nutrition/fridge-dishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      })
      const result = (await response.json()) as { dishes?: FridgeDish[]; error?: string }
      if (response.ok && result.dishes) setDishes(result.dishes)
      else setError(result.error ?? 'AI คิดเมนูไม่สำเร็จ')
    } catch {
      setError('เชื่อมต่อ AI ไม่ได้')
    } finally {
      setLoading(false)
    }
  }

  const record = ({ name, kcal, proteinG, carbsG, fatG }: FridgeDish) => {
    const { addFood, deleteFood } = useNutritionStore.getState()
    const id = addFood({ date, meal, name, kcal, proteinG, carbsG, fatG })
    toast.success(`บันทึก ${name} ${kcal.toLocaleString('th-TH')} kcal แล้ว`, {
      action: { label: 'ยกเลิก', onClick: () => deleteFood(id) },
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>มีอะไรในตู้เย็น ทำอะไรดี</DialogTitle>
        </DialogHeader>

        <form onSubmit={ask} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-sm font-bold">ของที่มี</span>
            <textarea
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              maxLength={MAX_INGREDIENT_TEXT}
              rows={3}
              placeholder="เช่น อกไก่ ไข่ บรอกโคลี ข้าวกล้อง"
              className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-slate-700"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="เป้าหมาย">
            {AIMS.map((option) => (
              <Chip key={option.value} pressed={aim === option.value} onClick={() => setAim(option.value)}>
                {option.label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="มื้อ">
            {MEALS.map((option) => (
              <Chip key={option.value} pressed={meal === option.value} onClick={() => setMeal(option.value)}>
                {option.label}
              </Chip>
            ))}
          </div>
          <Button type="submit" className="w-full gap-1.5" disabled={!ingredients.trim() || loading}>
            {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {loading ? 'กำลังคิดเมนู...' : 'ให้ AI แนะนำเมนู'}
          </Button>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            ข้อความที่พิมพ์จะถูกส่งไปยัง Google Gemini ตัวเลขเป็นค่าประมาณ และถ้าแพ้อาหารควรตรวจส่วนผสมเองอีกครั้ง
          </p>
        </form>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </p>
        )}

        <ul className="space-y-3">
          {dishes.map((dish, i) => (
            <li key={`${i}-${dish.name}`} className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100">{dish.name}</p>
                <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  ประมาณ {dish.kcal.toLocaleString('th-TH')} kcal · โปรตีน {dish.proteinG}&nbsp;ก. · คาร์บ {dish.carbsG}&nbsp;ก. · ไขมัน {dish.fatG}&nbsp;ก.
                  {dish.estimated && ' (บางส่วน AI ประมาณเอง)'}
                </p>
              </div>
              <ul className="flex flex-wrap gap-1" aria-label={`วัตถุดิบของ${dish.name}`}>
                {dish.ingredients.map((item, j) => (
                  <li
                    key={j}
                    className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {item.icon && <span aria-hidden>{item.icon} </span>}
                    {item.name} {item.grams.toLocaleString('th-TH')} ก.
                  </li>
                ))}
              </ul>
              {dish.steps.length > 0 && (
                <ol className="list-decimal space-y-0.5 pl-5 text-sm text-slate-700 dark:text-slate-200">
                  {dish.steps.map((step, j) => (
                    <li key={j}>{step}</li>
                  ))}
                </ol>
              )}
              <Button type="button" variant="outline" className="w-full" onClick={() => record(dish)}>
                บันทึกว่ากินแล้ว
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
