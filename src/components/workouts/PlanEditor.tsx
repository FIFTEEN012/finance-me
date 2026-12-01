'use client'

import { ArrowDown, ArrowUp, ClipboardList, Play, Sparkles, Trash2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MedicalNotice } from '@/components/workouts/MoveDetail'
import { EXERCISES } from '@/lib/fitness'
import { getMove } from '@/lib/moves'
import { DEFAULT_PLAN_ACTIVITY, effortChange, planFormat, planMinutes, withPreviousValues } from '@/lib/workoutPlan'
import { useWorkoutPlanStore } from '@/store/useWorkoutPlanStore'
import type { PlanMove, WorkoutPlan } from '@/types'

const selectClass = 'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm dark:bg-slate-900'

function clampInt(value: string, min: number, max: number): number {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

/**
 * The Coach's Effort Rating change to a Move: a badge such as "↑ จาก 3×12"
 * and a button that puts the previous sets and reps/seconds back.
 */
function EffortChangeRow({ pm, name, onUndo }: { pm: PlanMove; name: string; onUndo: () => void }) {
  if (!pm.previous) return null
  const change = effortChange(pm)
  const arrow = change === 'up' ? '↑ ' : change === 'down' ? '↓ ' : ''
  const from = `${pm.previous.sets}×${pm.previous.count}`
  const tone =
    change === 'down'
      ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200'
  const why = change === 'up' ? 'เพิ่มขึ้นเพราะครั้งก่อนรู้สึกง่าย' : change === 'down' ? 'ลดลงเพราะครั้งก่อนรู้สึกหนัก' : 'Coach ปรับจากความหนักครั้งก่อน'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`num inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-xs font-bold tabular-nums ${tone}`}
        title={why}
      >
        {arrow}จาก {from}
        <span className="sr-only"> ({why})</span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 gap-1 px-2 text-xs text-slate-600 dark:text-slate-300"
        aria-label={`คืนค่าเดิมของ ${name} (${from})`}
        onClick={onUndo}
      >
        <Undo2 className="h-3.5 w-3.5" aria-hidden /> คืนค่าเดิม
      </Button>
    </div>
  )
}

/** Edits the draft Workout Plan: change sets, reps/seconds and rest, remove or reorder Moves, straight sets or circuit, then start. */
export function PlanEditor({ hasActive }: { hasActive: boolean }) {
  const draft = useWorkoutPlanStore((s) => s.draft)
  const setDraft = useWorkoutPlanStore((s) => s.setDraft)
  const startPlan = useWorkoutPlanStore((s) => s.startPlan)

  if (!draft || draft.moves.length === 0) {
    return (
      <section className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        <ClipboardList className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden />
        <p>สร้างแผนออกกำลังกายเอง: กด &quot;เพิ่มในแผน&quot; ที่ท่าในคลังด้านล่าง แล้วปรับเซ็ตและครั้งได้ที่นี่</p>
      </section>
    )
  }

  const update = (next: Partial<WorkoutPlan>) => setDraft({ ...draft, ...next })
  const updateMove = (i: number, patch: Partial<PlanMove>) =>
    update({ moves: draft.moves.map((m, j) => (j === i ? { ...m, ...patch } : m)) })
  const replaceMove = (i: number, next: PlanMove) => update({ moves: draft.moves.map((m, j) => (j === i ? next : m)) })
  const swap = (i: number, j: number) => {
    if (j < 0 || j >= draft.moves.length) return
    const moves = [...draft.moves]
    ;[moves[i], moves[j]] = [moves[j], moves[i]]
    update({ moves })
  }

  const minutes = planMinutes(draft)

  return (
    <section className="space-y-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 dark:border-emerald-500/30 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-black text-slate-800 dark:text-slate-100">แผนของฉัน</h3>
        <p className="num text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">ประมาณ {minutes} นาที</p>
      </div>

      {draft.weeklyDay?.byCoach && (
        <div className="space-y-2">
          <p className="flex items-start gap-1.5 text-xs text-sky-700 dark:text-sky-300">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden />
            <span>Coach (AI) จัดแผนนี้จากท่าในคลังเท่านั้น ตรวจและปรับเซ็ต ครั้ง และเวลาพักให้เหมาะกับตัวเองก่อนเริ่ม</span>
          </p>
          <MedicalNotice />
        </div>
      )}

      <div>
        <label htmlFor="plan-activity" className="mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400">
          บันทึกเป็นประเภท (ใช้คำนวณแคลอรี่)
        </label>
        <select
          id="plan-activity"
          value={draft.activity || DEFAULT_PLAN_ACTIVITY}
          onChange={(e) => update({ activity: e.target.value })}
          className={selectClass}
        >
          {EXERCISES.filter((x) => x.value !== 'other').map((x) => (
            <option key={x.value} value={x.value}>{x.label}</option>
          ))}
        </select>
      </div>

      <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-emerald-600"
          checked={planFormat(draft) === 'circuit'}
          onChange={(e) => update({ format: e.target.checked ? 'circuit' : 'straight' })}
        />
        <span>
          <span className="font-bold">แบบวงจร (circuit)</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            ทำทุกท่าต่อกันท่าละ 1 เซ็ตเป็นหนึ่งรอบ จำนวนรอบเท่ากับเซ็ต (วอร์มอัพและคูลดาวน์ทำครั้งเดียว)
          </span>
        </span>
      </label>

      <ol className="space-y-2">
        {draft.moves.map((pm, i) => {
          const move = getMove(pm.moveId)
          const unit = move?.countMode === 'seconds' ? 'วินาที/เซ็ต' : 'ครั้ง/เซ็ต'
          return (
            <li key={`${pm.moveId}-${i}`} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate font-bold text-slate-800 dark:text-slate-100">
                  {i + 1}. {move?.name ?? pm.moveId}
                </p>
                <div className="flex flex-shrink-0 items-center">
                  <Button variant="ghost" size="icon" aria-label={`เลื่อน ${move?.name} ขึ้น`} disabled={i === 0} onClick={() => swap(i, i - 1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`เลื่อน ${move?.name} ลง`} disabled={i === draft.moves.length - 1} onClick={() => swap(i, i + 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`ลบ ${move?.name}`}
                    onClick={() => update({ moves: draft.moves.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
              {pm.previous && (
                <EffortChangeRow pm={pm} name={move?.name ?? pm.moveId} onUndo={() => replaceMove(i, withPreviousValues(pm))} />
              )}
              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs text-slate-500 dark:text-slate-400">
                  เซ็ต
                  <Input type="number" inputMode="numeric" min="1" max="10" value={pm.sets}
                    onChange={(e) => updateMove(i, { sets: clampInt(e.target.value, 1, 10) })} />
                </label>
                <label className="text-xs text-slate-500 dark:text-slate-400">
                  {unit}
                  <Input type="number" inputMode="numeric" min="1" max="600" value={pm.count}
                    onChange={(e) => updateMove(i, { count: clampInt(e.target.value, 1, 600) })} />
                </label>
                <label className="text-xs text-slate-500 dark:text-slate-400">
                  พัก (วินาที)
                  <Input type="number" inputMode="numeric" min="0" max="600" value={pm.restSeconds}
                    onChange={(e) => updateMove(i, { restSeconds: clampInt(e.target.value, 0, 600) })} />
                </label>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {hasActive && <p className="mr-auto text-xs text-amber-700 dark:text-amber-400">จบหรือยกเลิกแผนที่กำลังทำก่อน จึงเริ่มแผนใหม่ได้</p>}
        <Button variant="outline" onClick={() => setDraft(null)}>ล้างแผน</Button>
        <Button className="gap-1.5" disabled={hasActive} onClick={() => startPlan(draft)}>
          <Play className="h-4 w-4" /> เริ่ม
        </Button>
      </div>
    </section>
  )
}
