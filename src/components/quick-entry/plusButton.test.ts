import { describe, expect, it } from 'vitest'
import { DESKTOP_PLUS_BUTTON_CLASS } from './plusButton'

describe('DESKTOP_PLUS_BUTTON_CLASS', () => {
  const classes = DESKTOP_PLUS_BUTTON_CLASS.split(/\s+/)

  it('is hidden below lg so it never doubles the + in BottomNav', () => {
    expect(classes).toContain('hidden')
    expect(classes).not.toContain('flex')
  })

  it('shows from lg up', () => {
    expect(classes).toContain('lg:flex')
  })
})
