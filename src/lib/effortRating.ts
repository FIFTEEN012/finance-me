import type { EffortRating } from '@/types'

/** The Effort Rating choices with their Thai labels, easiest first. */
export const EFFORT_RATINGS: { value: EffortRating; label: string }[] = [
  { value: 'easy', label: 'ง่าย' },
  { value: 'right', label: 'พอดี' },
  { value: 'hard', label: 'หนัก' },
]

export function effortLabel(effort: EffortRating): string {
  return EFFORT_RATINGS.find((e) => e.value === effort)?.label ?? effort
}
