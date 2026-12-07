'use client'

import { useMemo, useState } from 'react'
import { Loader2, Settings2 } from 'lucide-react'
import { toast } from 'sonner'

import { ProfileDialog } from '@/components/nutrition/ProfileDialog'
import { ExerciseRow } from '@/components/today/ExerciseRow'
import { MealRow } from '@/components/today/MealRow'
import { PlanSettingsDialog } from '@/components/today/PlanSettingsDialog'
import { Button } from '@/components/ui/button'
import { dailyTarget } from '@/lib/dailyTarget'
import { LIBRARY } from '@/lib/dishes/library'
import { recommend } from '@/lib/fitness'
import { requestWeekMenu } from '@/lib/mealPlanClient'
import { dayView } from '@/lib/mealRules'
import { todayKey } from '@/lib/recurring'
import { cn } from '@/lib/utils'
import { useDailyPlanStore } from '@/store/useDailyPlanStore'
import { useNutritionStore, type ProfileInput } from '@/store/useNutritionStore'

const n = (value: number) => Math.round(value).toLocaleString('th-TH')

const PROTECTED = {
  minor: 'อายุต่ำกว่า 18 ปี แอปจึงจัดแผนแบบรักษาน้ำหนัก ไม่จัดแผนลดน้ำหนัก',
  underweight: 'ดัชนีมวลกายต่ำกว่า 18.5 แอปจึงจัดแผนแบบรักษาน้ำหนัก ไม่จัดแผนลดน้ำหนัก',
}

const card = 'rounded-2xl border-2 border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900'
const warning = 'rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300'

export default function TodayPage() {
  const { food, exercise, profile, calorieGoal, waterGoal, setGoals, setProfile } = useNutritionStore()
  const { dishes: ownDishes, settings, menu, setMenu } = useDailyPlanStore()
  const dishes = useMemo(() => [...LIBRARY, ...ownDishes], [ownDishes])
  const today = todayKey()
  const [planning, setPlanning] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const target = profile ? dailyTarget(profile, calorieGoal, exercise, today) : null
  const planned = menu?.days.some((d) => d.date === today) ? menu : null
  const view = target && planned
    ? dayView({ date: today, menu: planned, food, target: target.total, floor: target.floor, dishes, settings })
    : null

  const makeWeek = async () => {
    if (!target) return
    setPlanning(true)
    try {
      const result = await requestWeekMenu({
        startDate: today, target: target.base, floor: target.floor, dishes, settings, food,
      })
      setMenu(result.menu)
      setNotice(result.notice)
    } finally {
      setPlanning(false)
    }
  }

  const saveProfile = (input: ProfileInput) => {
    setProfile(input)
    const rec = recommend({ ...input, updatedAt: '' })
    setGoals(rec.calories, rec.water)
    setProfileOpen(false)
    toast.success(`ตั้งเป้าเป็น ${n(rec.calories)} kcal ต่อวัน`)
  }

  const eatenKcal = view?.eatenKcal ?? food.filter((e) => e.date === today).reduce((sum, e) => sum + e.kcal, 0)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-black text-slate-800 dark:text-slate-100">แผนประจำวัน</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">เมนูและการออกกำลังของวันนี้ ตามเป้าแคลอรี่ของคุณ</p>
        </div>
        <Button type="button" variant="outline" onClick={() => setSettingsOpen(true)} className="gap-1.5">
          <Settings2 className="h-4 w-4" aria-hidden /> ตั้งค่าแผน
        </Button>
      </div>

      {!target ? (
        <section className={cn(card, 'space-y-3')}>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            กรอกข้อมูลร่างกายก่อน แอปจะคำนวณเป้าแคลอรี่และจัดเมนูให้
          </p>
          <Button type="button" onClick={() => setProfileOpen(true)}>กรอกข้อมูล</Button>
        </section>
      ) : (
        <>
          <section className={cn(card, 'space-y-2')} aria-label="เป้าแคลอรี่วันนี้">
            <p className="num tabular-nums">
              <span className="text-3xl font-black text-slate-800 dark:text-slate-100">{n(eatenKcal)}</span>
              <span className="text-sm text-slate-500 dark:text-slate-400"> / เป้า {n(target.total)} kcal</span>
            </p>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={cn('h-full rounded-full', eatenKcal > target.total ? 'bg-red-500' : 'bg-orange-500')}
                style={{ width: `${Math.min(100, Math.round((eatenKcal / target.total) * 100))}%` }}
              />
            </div>
            {target.burned > 0 && (
              <p className="text-xs text-violet-700 dark:text-violet-400">
                เป้า {n(target.base)} + ออกกำลัง {n(target.burned)} kcal
              </p>
            )}
          </section>

          {target.protectedReason && <p className={warning}>{PROTECTED[target.protectedReason]}</p>}
          {target.suggested !== null && (
            <div className={cn(warning, 'flex flex-wrap items-center justify-between gap-2')}>
              <p>เป้าที่แนะนำจากข้อมูลของคุณคือ {n(target.suggested)} kcal</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setGoals(target.suggested!, waterGoal)}>
                ใช้ค่านี้
              </Button>
            </div>
          )}

          {notice && <p role="status" className={warning}>{notice}</p>}
          {view && view.overBy > 0 && <p className={warning}>วันนี้เกินเป้าประมาณ {n(view.overBy)} kcal</p>}
          {view?.belowFloor && (
            <p className={warning}>วันนี้รวมแล้วยังไม่ถึงขั้นต่ำ {n(target.floor)} kcal ควรกินเพิ่ม</p>
          )}

          <section className={card} aria-labelledby="today-meals">
            <div className="flex items-center justify-between gap-2">
              <h3 id="today-meals" className="font-bold text-slate-700 dark:text-slate-200">มื้ออาหารวันนี้</h3>
              {view && (
                <Button type="button" variant="ghost" size="sm" onClick={makeWeek} disabled={planning} className="h-7 gap-1 text-xs">
                  {planning && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                  {planning ? 'กำลังจัดเมนู...' : 'จัด 7 วันใหม่'}
                </Button>
              )}
            </div>
            {view ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {view.slots.map((slot) => (
                  <MealRow key={slot.meal} date={today} slot={slot} target={target.total} dishes={dishes} />
                ))}
              </ul>
            ) : (
              <div className="space-y-2 pt-2">
                <p className="text-sm text-slate-500 dark:text-slate-400">ยังไม่มีเมนูสำหรับวันนี้</p>
                <Button type="button" onClick={makeWeek} disabled={planning} className="gap-1.5">
                  {planning && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  {planning ? 'กำลังจัดเมนู...' : 'จัดแผน 7 วัน'}
                </Button>
              </div>
            )}
          </section>
        </>
      )}

      <ExerciseRow today={today} />

      <p className="text-xs text-slate-500 dark:text-slate-400">
        ตัวเลขเป็นค่าประมาณ ไม่ใช่คำแนะนำทางการแพทย์ ผู้มีโรคประจำตัว ตั้งครรภ์ หรือให้นมบุตร ควรปรึกษาแพทย์หรือนักกำหนดอาหาร
      </p>

      <PlanSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} profile={profile} onSubmit={saveProfile} />
    </div>
  )
}
