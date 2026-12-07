import { ICONS } from './dishes/icons'
import { INGREDIENTS } from './dishes/ingredients'
import type { ScheduleEntry } from './marathonSchedule'
import type { DishTag } from '@/types'

/** An easy run shorter than this takes under about an hour and needs no extra food. */
const SHORT_RUN_KM = 8

type Idea = [label: string, ingredientIds: string[]]

const MEALS: Idea[] = [
  ['ข้าวสวยกับอกไก่', ['rice', 'chicken-breast']],
  ['ข้าวสวยกับไข่ต้ม', ['rice', 'egg-boiled']],
  ['ข้าวสวยกับเต้าหู้', ['rice', 'tofu']],
]
const SNACKS: Idea[] = [
  ['กล้วย 1 ลูก', ['banana']],
  ['ขนมปังโฮลวีต 1–2 แผ่น', ['wheat-bread']],
  ['มันหวานต้ม', ['sweet-potato']],
]

const tagsById = new Map(INGREDIENTS.map((i) => [i.id, i.tags]))

const allowed = (ideas: Idea[], avoid: DishTag[]) =>
  ideas
    .filter(([, ids]) => !ids.some((id) => tagsById.get(id)!.some((tag) => avoid.includes(tag))))
    .map(([label, ids]) => ({ label, icons: ids.map((id) => ICONS[id]) }))

export interface PreRunAdvice {
  note: string
  windows: { when: string; options: { label: string; icons: string[] }[] }[]
}

/** What to eat before a scheduled run. General guidance, not personal advice. */
export function preRunFood(run: Pick<ScheduleEntry, 'kind' | 'distanceKm'>, avoid: DishTag[]): PreRunAdvice {
  const snacks = allowed(SNACKS, avoid)
  if (run.kind === 'easy' && run.distanceKm < SHORT_RUN_KM) {
    return {
      note: 'ระยะสั้น ไม่จำเป็นต้องกินเพิ่มถ้าไม่หิว ดื่มน้ำให้พอ',
      windows: [{ when: 'ถ้าหิว 30–60 นาทีก่อนวิ่ง', options: snacks }],
    }
  }
  return {
    note: run.kind === 'race'
      ? 'วันแข่งกินของที่เคยกินตอนซ้อม ไม่ลองของใหม่'
      : 'เลือกของย่อยง่าย ไขมันไม่มาก และดื่มน้ำให้พอ',
    windows: [
      { when: '2–3 ชม. ก่อนวิ่ง', options: allowed(MEALS, avoid) },
      { when: '30–60 นาทีก่อนวิ่ง', options: snacks },
    ],
  }
}
