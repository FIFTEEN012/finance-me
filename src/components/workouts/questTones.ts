import { cn } from '@/lib/utils'

/*
 * DESIGN.md colour roles for the workouts screens, from the `--quest-*` tokens
 * (globals.css) so light, dark and accent themes follow: green (primary) for
 * progress, today and chosen options; blue (secondary) for info and guidance.
 */

/** A capsule toggle (aria-pressed chip), chosen or not; callers add the size. */
export function pillToggleClass(active: boolean): string {
  return cn(
    'rounded-full border-2 font-bold transition-colors',
    active
      ? 'border-[var(--quest-primary)] bg-[var(--quest-primary-container)] text-[var(--quest-on-primary-container)]'
      : 'border-slate-200 bg-white text-slate-600 hover:border-[var(--quest-primary-container)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
  )
}

/** Green tint: today, progress, a Move made harder. */
export const PRIMARY_SOFT =
  'border-[var(--quest-primary-container)] bg-[var(--quest-primary-container)]/10 text-[var(--quest-primary)] dark:text-[var(--quest-primary-container)]'

/** Blue tint: Coach info and guidance, a Move made easier. */
export const INFO_SOFT =
  'border-[var(--quest-secondary-container)] bg-[var(--quest-secondary-container)]/10 text-[var(--quest-secondary-ink)] dark:text-[var(--quest-secondary-container)]'

/** Blue text alone, for a guidance line. */
export const INFO_TEXT = 'text-[var(--quest-secondary)] dark:text-[var(--quest-secondary-container)]'

/** Solid green fill for a done mark. */
export const PRIMARY_FILL = 'bg-[var(--quest-primary-container)] text-[var(--quest-on-primary-container)]'

/** Hard bottom offset shadow of a tactile card or button (DESIGN.md), keyed by depth in px. */
export const tactileShadow = { 3: 'shadow-[0_3px_0_0_var(--quest-outline-variant)]', 4: 'shadow-[0_4px_0_0_var(--quest-outline-variant)]' } as const
