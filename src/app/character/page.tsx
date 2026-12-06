'use client'

/** The wardrobe screen: the Character on top, category chips, the items below. */
import { useState } from 'react'
import { Lock } from 'lucide-react'

import { CharacterArt } from '@/components/character/CharacterArt'
import { useCharacterLook } from '@/components/character/CharacterAvatar'
import { useXp } from '@/hooks/useXp'
import { COLOR_SLOTS, WARDROBE, WARDROBE_CATEGORIES, unlockLevel, unlockedLevel, type ColorSlot } from '@/lib/character'
import { cn } from '@/lib/utils'
import { useCharacterStore } from '@/store/useCharacterStore'

const COLOR_LABELS: Record<ColorSlot, string> = { skin: 'สีผิว', hairColor: 'สีผม', topColor: 'สีเสื้อ' }

export default function CharacterPage() {
  const look = useCharacterLook()
  const choose = useCharacterStore((s) => s.choose)
  const stored = useCharacterStore((s) => s.character)
  const open = unlockedLevel(stored, useXp().level)
  const [selected, setSelected] = useState(WARDROBE_CATEGORIES[0].key)
  const category = WARDROBE_CATEGORIES.find((c) => c.key === selected) ?? WARDROBE_CATEGORIES[0]
  const { part, color } = category

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="sr-only">ตัวละครของฉัน</h1>

      <div
        role="img"
        aria-label="ตัวอย่างตัวละครของฉัน"
        className="flex h-72 items-end justify-center overflow-hidden rounded-[28px] border-2 border-b-[6px] border-slate-200 bg-[linear-gradient(#dbeafe_0_72%,#bbf7d0_72%)] sm:h-80 dark:border-slate-800"
      >
        <CharacterArt look={look} idle className="h-[96%]" />
      </div>

      <div role="group" aria-label="หมวดของตู้เสื้อผ้า" className="flex gap-2 overflow-x-auto pb-1">
        {WARDROBE_CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={c.key === category.key}
            onClick={() => setSelected(c.key)}
            className={cn(
              'shrink-0 cursor-pointer whitespace-nowrap rounded-2xl border-2 border-b-4 px-3 py-1.5 text-xs font-black transition-colors',
              c.key === category.key
                ? 'border-[var(--quest-primary-container)] bg-lime-100 text-slate-900 dark:bg-lime-950 dark:text-white'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {color && (
        <div role="group" aria-label={COLOR_LABELS[color]} className="flex flex-wrap gap-3 px-1">
          {COLOR_SLOTS[color].map((value, i) => (
            <button
              key={value}
              type="button"
              aria-label={`${COLOR_LABELS[color]} แบบที่ ${i + 1}`}
              aria-pressed={look[color] === i}
              onClick={() => choose(color, i)}
              className={cn(
                'size-10 cursor-pointer rounded-full border-4 border-white dark:border-slate-900',
                look[color] === i ? 'ring-4 ring-[var(--quest-primary-container)]' : 'ring-2 ring-slate-200 dark:ring-slate-700'
              )}
              style={{ backgroundColor: value }}
            />
          ))}
        </div>
      )}

      {part && (
        <div role="group" aria-label={category.label} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {WARDROBE[part].map((item) => {
            const needs = unlockLevel(part, item.id)
            const locked = needs > open
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={look[part] === item.id}
                disabled={locked}
                onClick={() => choose(part, item.id)}
                className={cn(
                  'flex h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-[5px] text-xs font-bold',
                  locked ? 'cursor-not-allowed' : 'cursor-pointer',
                  look[part] === item.id
                    ? 'border-[var(--quest-primary-container)] bg-lime-50 text-slate-900 dark:bg-lime-950 dark:text-white'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                )}
              >
                <CharacterArt
                  look={{ ...look, [part]: item.id }}
                  view={part}
                  className={cn('h-[70px] w-full', locked && 'opacity-40 grayscale')}
                />
                {item.label}
                {locked && (
                  <span className="flex items-center gap-1 text-[11px] font-black text-slate-500 dark:text-slate-400">
                    <Lock className="size-3" aria-hidden="true" />
                    ปลดล็อก Lv.{needs}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
