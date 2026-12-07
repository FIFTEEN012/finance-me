import type { Dish } from '@/types'

/** What is in a dish. Grams are shown only where the user does the cooking. */
export function IngredientChips({ dish }: { dish: Dish }) {
  if (!dish.ingredients) return null
  const home = dish.source === 'home'

  return (
    <div className="space-y-1">
      {!home && <p className="text-xs text-slate-500 dark:text-slate-400">ส่วนประกอบโดยประมาณ</p>}
      <ul className="flex flex-wrap gap-1" aria-label={`วัตถุดิบของ${dish.name}`}>
        {dish.ingredients.map((i) => (
          <li
            key={i.name}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            <span aria-hidden>{i.icon}</span>
            <span className="min-w-0 break-words">
              {i.name}
              {home && ` ${Math.round(i.grams).toLocaleString('th-TH')} ก.`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
