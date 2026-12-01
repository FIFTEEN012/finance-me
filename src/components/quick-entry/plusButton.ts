import { cn } from '@/lib/utils'

/**
 * The look of the + that opens Quick Entry, shared by BottomNav, the floating
 * + and the × that closes the wheel. Sizes and positions: src/lib/quickEntryPlus.ts.
 */

/** The green quest + (DESIGN.md §Buttons): 2px border, 4px lip. */
export const PLUS_BUTTON_CLASS =
  'flex items-center justify-center rounded-2xl border-2 border-b-4 border-[var(--quest-primary)] bg-[var(--quest-primary-container)] text-white shadow-[0_4px_0_0_var(--quest-primary)]'

/** Pressable: grows on hover, drops 2px onto a 2px lip when pressed. */
export const PLUS_BUTTON_PRESS_CLASS =
  'select-none transition-transform hover:scale-105 active:translate-y-[2px] active:border-b-2 motion-reduce:transition-none motion-reduce:hover:scale-100'

export const PLUS_ICON_CLASS = 'size-7 stroke-[3.2px]'

/**
 * The floating + on desktop: hidden below lg, where BottomNav has its own +.
 * The visibility classes go last so `cn` keeps `hidden` over the base `flex`.
 */
export const DESKTOP_PLUS_BUTTON_CLASS = cn(
  PLUS_BUTTON_CLASS,
  PLUS_BUTTON_PRESS_CLASS,
  'fixed left-1/2 z-40 -translate-x-1/2 hidden lg:flex'
)
