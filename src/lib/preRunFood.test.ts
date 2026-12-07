import { describe, expect, it } from 'vitest'
import { preRunFood } from './preRunFood'

const labels = (advice: ReturnType<typeof preRunFood>) =>
  advice.windows.flatMap((w) => w.options.map((o) => o.label))

describe('preRunFood', () => {
  it('asks for nothing more than an optional snack before a short easy run', () => {
    const advice = preRunFood({ kind: 'easy', distanceKm: 5 }, [])
    expect(advice.windows.map((w) => w.when)).toEqual(['ถ้าหิว 30–60 นาทีก่อนวิ่ง'])
    expect(advice.note).toContain('ไม่จำเป็นต้องกินเพิ่ม')
  })

  it('suggests a meal and then a snack before every other run', () => {
    for (const run of [
      { kind: 'easy', distanceKm: 8 },
      { kind: 'long', distanceKm: 6 },
      { kind: 'fast', distanceKm: 4 },
      { kind: 'race', distanceKm: 10 },
    ] as const) {
      expect(preRunFood(run, []).windows.map((w) => w.when), run.kind)
        .toEqual(['2–3 ชม. ก่อนวิ่ง', '30–60 นาทีก่อนวิ่ง'])
    }
  })

  it('warns against new food on race day', () => {
    expect(preRunFood({ kind: 'race', distanceKm: 10 }, []).note).toContain('ไม่ลองของใหม่')
  })

  it('leaves out food the user avoids and still has something to offer', () => {
    const advice = preRunFood({ kind: 'long', distanceKm: 15 }, ['chicken', 'egg', 'gluten'])
    expect(labels(advice)).toEqual(['ข้าวสวยกับเต้าหู้', 'กล้วย 1 ลูก', 'มันหวานต้ม'])
  })

  it('shows an icon for every ingredient of an option', () => {
    const [meal] = preRunFood({ kind: 'long', distanceKm: 15 }, []).windows[0].options
    expect(meal).toEqual({ label: 'ข้าวสวยกับอกไก่', icons: ['🍚', '🍗'] })
  })
})
