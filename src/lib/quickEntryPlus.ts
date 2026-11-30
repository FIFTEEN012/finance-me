/**
 * Where the + that opens Quick Entry is drawn: in BottomNav on phones, floating
 * on lg+, and as the × that closes the wheel. BottomNav, the floating + and the
 * wheel all read these, so the wheel's anchor matches the buttons (px).
 */

/** BottomNav: a capsule `bottom` above the screen bottom, `height` tall; its + is lifted `plusLift` above the capsule's middle. */
export const BOTTOM_NAV = { bottom: 16, height: 72, plusSize: 52, plusLift: 18 } as const

/** The floating + on lg+ (BottomNav is hidden there). */
export const DESKTOP_PLUS = { bottom: 24, size: 56 } as const

/** The × that replaces the + while the wheel is open. */
export const CLOSE_SIZE = DESKTOP_PLUS.size

/** Tailwind's lg breakpoint: BottomNav below it, the floating + from it. */
export const DESKTOP_MIN_WIDTH = 1024

/** Centre of the + above the bottom of the screen: where the wheel fans from. */
export const PHONE_PLUS_CENTER = BOTTOM_NAV.bottom + BOTTOM_NAV.height / 2 + BOTTOM_NAV.plusLift
export const DESKTOP_PLUS_CENTER = DESKTOP_PLUS.bottom + DESKTOP_PLUS.size / 2
