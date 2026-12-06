/**
 * The Character (GLOSSARY): what can be chosen and what gets drawn. The stored
 * record may hold values this version does not know (written by a newer one);
 * they are kept, and the default is drawn in their place.
 */

export const SKIN_COLORS = ['#ffe0c7', '#f6c6a0', '#d99a6c', '#9c6644'] as const
export const HAIR_COLORS = ['#3b2f2f', '#7c4a21', '#e8b04b', '#e76f8a', '#4f6bd6'] as const
export const TOP_COLORS = ['#58cc02', '#38bdf8', '#fb7185', '#a78bfa', '#fbbf24'] as const

/** The Wardrobe Items of each part, in the order the wardrobe shows them. */
export const WARDROBE = {
  hair: [
    { id: 'short', label: 'สั้น' },
    { id: 'bob', label: 'บ๊อบ' },
    { id: 'pony', label: 'หางม้า' },
  ],
  face: [
    { id: 'smile', label: 'ยิ้ม' },
    { id: 'happy', label: 'ตาหยี' },
    { id: 'wow', label: 'ตาโต' },
  ],
  top: [
    { id: 'tee', label: 'เสื้อยืด' },
    { id: 'stripe', label: 'ลายทาง' },
    { id: 'uniform', label: 'ชุดนักเรียน' },
  ],
  bottom: [
    { id: 'jeans', label: 'ยีนส์' },
    { id: 'shorts', label: 'ขาสั้น' },
    { id: 'skirt', label: 'กระโปรง' },
  ],
  shoes: [
    { id: 'sneaker', label: 'ผ้าใบ' },
    { id: 'school', label: 'นักเรียน' },
  ],
  hat: [
    { id: 'none', label: 'ไม่ใส่' },
    { id: 'cap', label: 'แก๊ป' },
  ],
  glasses: [
    { id: 'none', label: 'ไม่ใส่' },
    { id: 'round', label: 'กลม' },
  ],
  bag: [
    { id: 'none', label: 'ไม่ใส่' },
    { id: 'back', label: 'เป้' },
  ],
} as const

export type CharacterPart = keyof typeof WARDROBE
export type PartId<P extends CharacterPart> = (typeof WARDROBE)[P][number]['id']

export const COLOR_SLOTS = { skin: SKIN_COLORS, hairColor: HAIR_COLORS, topColor: TOP_COLORS } as const
export type ColorSlot = keyof typeof COLOR_SLOTS

/** What gets drawn: an item per part and an index into each colour list. */
export type CharacterLook = { [P in CharacterPart]: PartId<P> } & Record<ColorSlot, number>

export const DEFAULT_LOOK: CharacterLook = {
  skin: 1,
  hair: 'bob',
  hairColor: 0,
  face: 'smile',
  top: 'tee',
  topColor: 0,
  bottom: 'jeans',
  shoes: 'sneaker',
  hat: 'none',
  glasses: 'none',
  bag: 'none',
}

/** The wardrobe screen's category chips. Skin is a colour only. */
export const WARDROBE_CATEGORIES: { key: string; label: string; part?: CharacterPart; color?: ColorSlot }[] = [
  { key: 'skin', label: 'สีผิว', color: 'skin' },
  { key: 'hair', label: 'ทรงผม', part: 'hair', color: 'hairColor' },
  { key: 'face', label: 'หน้าตา', part: 'face' },
  { key: 'top', label: 'เสื้อ', part: 'top', color: 'topColor' },
  { key: 'bottom', label: 'ท่อนล่าง', part: 'bottom' },
  { key: 'shoes', label: 'รองเท้า', part: 'shoes' },
  { key: 'hat', label: 'หมวก', part: 'hat' },
  { key: 'glasses', label: 'แว่น', part: 'glasses' },
  { key: 'bag', label: 'กระเป๋า', part: 'bag' },
]

/** The stored record as something drawable: missing or unknown values become the default. */
export function resolveLook(stored: unknown): CharacterLook {
  const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>
  const look: Record<string, string | number> = { ...DEFAULT_LOOK }
  for (const [part, items] of Object.entries(WARDROBE)) {
    const value = raw[part]
    if (items.some((item) => item.id === value)) look[part] = value as string
  }
  for (const [slot, colors] of Object.entries(COLOR_SLOTS)) {
    const value = raw[slot]
    if (typeof value === 'number' && colors[value] !== undefined) look[slot] = value
  }
  return look as CharacterLook
}
