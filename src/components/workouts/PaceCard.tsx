'use client'

/** The recent 5K or 10K time the paces come from, and the finish time to expect. */
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Choice } from '@/components/workouts/Choice'
import { RACE_KM, type RaceDistance } from '@/lib/marathonSchedule'
import { formatRunTime, predictSeconds, recentResultFrom, suggestedResult, type RecentResult } from '@/lib/runPace'
import type { ExerciseEntry } from '@/types'

const OPTIONS: { value: '5' | '10'; label: string }[] = [
  { value: '5', label: '5K' },
  { value: '10', label: '10K' },
]

interface Props {
  result?: RecentResult
  raceDistance: RaceDistance
  runs: ExerciseEntry[]
  today: string
  onSave: (result: RecentResult) => void
}

export function PaceCard({ result, raceDistance, runs, today, onSave }: Props) {
  const [editing, setEditing] = useState(false)

  if (result && !editing) {
    return (
      <div className="space-y-1 rounded-xl border-2 border-slate-200 p-3 text-sm dark:border-slate-700">
        <div className="flex items-center justify-between gap-2">
          <p className="text-slate-600 dark:text-slate-300">
            pace คิดจาก {result.distanceKm}K {formatRunTime(result.seconds)}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>แก้เวลา</Button>
        </div>
        <p className="font-black text-slate-800 dark:text-slate-100">
          เวลาเข้าเส้นชัยที่คาด {formatRunTime(predictSeconds(result, RACE_KM[raceDistance]))}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          เป็นค่าประมาณ{raceDistance === '10k' ? '' : ' และมักเร็วกว่าความจริงถ้ายังซ้อมระยะสะสมน้อย'}
        </p>
      </div>
    )
  }

  return (
    <PaceForm
      start={result ?? suggestedResult(runs, today)}
      fromLog={!result}
      onSave={(next) => {
        onSave(next)
        setEditing(false)
      }}
      onCancel={result ? () => setEditing(false) : undefined}
    />
  )
}

function PaceForm({ start, fromLog, onSave, onCancel }: {
  start: RecentResult | null
  fromLog: boolean
  onSave: (result: RecentResult) => void
  onCancel?: () => void
}) {
  const [distance, setDistance] = useState<'5' | '10'>(start?.distanceKm === 10 ? '10' : '5')
  const [minutes, setMinutes] = useState(start ? String(Math.floor(start.seconds / 60)) : '')
  const [seconds, setSeconds] = useState(start ? String(start.seconds % 60) : '')
  const result = recentResultFrom(distance === '10' ? 10 : 5, minutes === '' ? NaN : Number(minutes), Number(seconds))

  return (
    <form
      className="space-y-2 rounded-xl border-2 border-slate-200 p-3 dark:border-slate-700"
      onSubmit={(e) => {
        e.preventDefault()
        if (result) onSave(result)
      }}
    >
      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">ใส่เวลาวิ่งล่าสุด เพื่อรู้ pace ที่ควรซ้อม</p>
      <Choice label="ระยะที่วิ่ง" options={OPTIONS} value={distance} onChange={setDistance} />
      <div className="flex items-center gap-2 text-sm">
        <Input value={minutes} onChange={(e) => setMinutes(e.target.value)} inputMode="numeric" aria-label="นาที" placeholder="30" className="w-20" />
        นาที
        <Input value={seconds} onChange={(e) => setSeconds(e.target.value)} inputMode="numeric" aria-label="วินาที" placeholder="00" className="w-20" />
        วินาที
      </div>
      {fromLog && start && <p className="text-[11px] text-slate-500 dark:text-slate-400">เติมจากบันทึกวิ่งให้แล้ว ตรวจก่อนกดใช้</p>}
      {minutes !== '' && !result && <p className="text-xs text-red-500">เวลานี้อยู่นอกช่วงที่คำนวณได้</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!result}>ใช้เวลานี้</Button>
        {onCancel && <Button type="button" size="sm" variant="outline" onClick={onCancel}>ยกเลิก</Button>}
      </div>
    </form>
  )
}
