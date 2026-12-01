'use client'

import { useState, type ReactNode } from 'react'
import { Check, Flag, Info, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { MoveDetailDialog } from '@/components/workouts/MoveDetail'
import { EffortChoice } from '@/components/workouts/EffortChoice'
import { FALLBACK_WEIGHT_KG, estimateBurn, exerciseLabel } from '@/lib/fitness'
import { getMove, type Move } from '@/lib/moves'
import { checklistSections, planMinutes, type ChecklistSection, type PlanStep } from '@/lib/workoutPlan'
import { todayKey } from '@/lib/recurring'
import { cn } from '@/lib/utils'
import { useNutritionStore } from '@/store/useNutritionStore'
import { sessionMoves, useWorkoutPlanStore, type ActivePlan } from '@/store/useWorkoutPlanStore'
import type { EffortRating } from '@/types'

function FinishDialog({ active, open, onOpenChange }: { active: ActivePlan; open: boolean; onOpenChange: (o: boolean) => void }) {
  const finishPlan = useWorkoutPlanStore((s) => s.finishPlan)
  const weight = useNutritionStore((s) => s.profile?.weightKg) ?? FALLBACK_WEIGHT_KG
  const [minutes, setMinutes] = useState(() => String(Math.max(1, planMinutes(active.plan))))
  const [effort, setEffort] = useState<EffortRating | undefined>()
  const mins = Number(minutes)
  const invalid = minutes === '' || !Number.isInteger(mins) || mins <= 0 || mins > 600
  const kcal = invalid ? 0 : estimateBurn(active.plan.activity, mins, weight)
  const done = sessionMoves(active)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full sm:max-w-md">
        <DialogHeader>
          <DialogTitle>จบแผนและบันทึก</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (invalid) return
            finishPlan({ date: todayKey(), minutes: mins, kcal, effort })
            toast.success(`บันทึก${exerciseLabel(active.plan.activity)} ${mins} นาทีแล้ว`)
            onOpenChange(false)
          }}
        >
          <div>
            <Label htmlFor="finish-minutes" className="mb-1.5 block text-sm">เวลา (นาที) ตามแผน แก้ได้</Label>
            <Input id="finish-minutes" type="number" inputMode="numeric" min="1" step="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            {invalid && minutes !== '' && <p className="mt-1 text-xs text-red-500">ใส่ 1 – 600 นาที</p>}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {exerciseLabel(active.plan.activity)} ≈ <span className="num font-bold tabular-nums">{kcal}</span> kcal ·
            ทำแล้ว {done.length} จาก {active.plan.moves.length} ท่า
          </p>
          <EffortChoice value={effort} onChange={setEffort} />
          {done.length === 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">ยังไม่ได้ติ๊กเซ็ตไหนเลย จะบันทึกเฉพาะเวลาโดยไม่มีรายการท่า</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>กลับไปทำต่อ</Button>
            <Button type="submit" disabled={invalid}>บันทึก</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const PART_LABELS = { warmUp: 'วอร์มอัพ', coolDown: 'คูลดาวน์' } as const

function unitOf(move: Move | undefined): string {
  return move?.countMode === 'seconds' ? 'วินาที' : 'ครั้ง'
}

function SetTick({ label, done, onClick, children }: { label: string; done: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex h-10 min-w-10 flex-shrink-0 items-center justify-center gap-1 rounded-xl border-2 px-3 text-sm font-bold transition-colors',
        done
          ? 'border-violet-500 bg-violet-500 text-white'
          : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
      )}
    >
      {done && <Check className="h-4 w-4" aria-hidden />}
      {children}
    </button>
  )
}

function InfoButton({ move, onDetail }: { move: Move | undefined; onDetail: (m: Move) => void }) {
  if (!move) return null
  return (
    <Button variant="ghost" size="icon" aria-label={`วิธีทำ ${move.name}`} onClick={() => onDetail(move)}>
      <Info className="h-4 w-4" />
    </Button>
  )
}

interface SectionProps {
  section: ChecklistSection
  active: ActivePlan
  onToggle: (moveIndex: number, setIndex: number) => void
  onDetail: (m: Move) => void
}

/** One stretch of the checklist: Moves with all their sets, or one circuit round with each Move once. */
function ChecklistSectionView({ section, active, onToggle, onDetail }: SectionProps) {
  if (section.kind === 'round') {
    const allDone = section.steps.every(({ moveIndex, setIndex }: PlanStep) => active.done[moveIndex]?.[setIndex])
    return (
      <div className="space-y-2">
        <h4 className={cn('num text-sm font-black tabular-nums', allDone ? 'text-violet-700 dark:text-violet-400' : 'text-slate-700 dark:text-slate-200')}>
          รอบ {section.round}/{section.rounds}
        </h4>
        <ol className="space-y-2">
          {section.steps.map(({ moveIndex, setIndex }) => {
            const pm = active.plan.moves[moveIndex]
            const move = getMove(pm.moveId)
            const name = move?.name ?? pm.moveId
            return (
              <li key={moveIndex} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 pl-3 dark:border-slate-700">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-800 dark:text-slate-100">{name}</p>
                  <p className="num text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {pm.count} {unitOf(move)} · พัก {pm.restSeconds} วินาที
                  </p>
                </div>
                <InfoButton move={move} onDetail={onDetail} />
                <SetTick
                  label={`${name} รอบ ${section.round}`}
                  done={active.done[moveIndex]?.[setIndex] ?? false}
                  onClick={() => onToggle(moveIndex, setIndex)}
                />
              </li>
            )
          })}
        </ol>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {section.part && <h4 className="text-sm font-black text-slate-700 dark:text-slate-200">{PART_LABELS[section.part]}</h4>}
      <ol className="space-y-2">
        {section.moveIndexes.map((i) => {
          const pm = active.plan.moves[i]
          const move = getMove(pm.moveId)
          const name = move?.name ?? pm.moveId
          return (
            <li key={`${pm.moveId}-${i}`} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-800 dark:text-slate-100">{name}</p>
                  <p className="num text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {pm.sets} เซ็ต × {pm.count} {unitOf(move)} · พัก {pm.restSeconds} วินาที
                  </p>
                </div>
                <InfoButton move={move} onDetail={onDetail} />
              </div>
              <div className="flex flex-wrap gap-2">
                {(active.done[i] ?? []).map((d, j) => (
                  <SetTick key={j} label={`${name} เซ็ต ${j + 1}`} done={d} onClick={() => onToggle(i, j)}>
                    {j + 1}
                  </SetTick>
                ))}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** The in-progress Workout Plan as a checklist: tick each set (in a circuit, each Move once per round), open a Move's how-to, finish or cancel. */
export function ActivePlanChecklist({ active }: { active: ActivePlan }) {
  const toggleSet = useWorkoutPlanStore((s) => s.toggleSet)
  const cancelPlan = useWorkoutPlanStore((s) => s.cancelPlan)
  const [detail, setDetail] = useState<Move | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)

  const total = active.done.reduce((n, sets) => n + sets.length, 0)
  const ticked = active.done.reduce((n, sets) => n + sets.filter(Boolean).length, 0)

  return (
    <section className="space-y-3 rounded-2xl border-2 border-violet-200 bg-white p-4 dark:border-violet-500/30 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-black text-slate-800 dark:text-slate-100">กำลังออกกำลังกาย</h3>
        <p className="num text-sm font-bold tabular-nums text-violet-700 dark:text-violet-400">
          {ticked}/{total} เซ็ต
        </p>
      </div>

      <div className="space-y-3">
        {checklistSections(active.plan).map((section) => (
          <ChecklistSectionView
            key={section.kind === 'round' ? `round-${section.round}` : `moves-${section.part ?? 'all'}`}
            section={section}
            active={active}
            onToggle={toggleSet}
            onDetail={setDetail}
          />
        ))}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" className="gap-1.5" onClick={() => setCancelOpen(true)}>
          <X className="h-4 w-4" /> ยกเลิก
        </Button>
        <Button className="gap-1.5" onClick={() => setFinishOpen(true)}>
          <Flag className="h-4 w-4" /> จบ
        </Button>
      </div>

      {finishOpen && <FinishDialog active={active} open={finishOpen} onOpenChange={setFinishOpen} />}
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="ยกเลิกแผนนี้?"
        description="แผนที่กำลังทำจะถูกทิ้งและไม่บันทึกการออกกำลังกาย"
        confirmLabel="ทิ้งแผน"
        onConfirm={() => {
          cancelPlan()
          setCancelOpen(false)
        }}
      />
      <MoveDetailDialog move={detail} onOpenChange={(open) => !open && setDetail(null)} />
    </section>
  )
}
