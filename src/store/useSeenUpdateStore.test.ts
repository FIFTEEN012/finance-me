import { beforeEach, describe, expect, it } from 'vitest'
import { UPDATES } from '@/lib/updates'
import { useSeenUpdateStore } from './useSeenUpdateStore'

const state = () => useSeenUpdateStore.getState()

describe('useSeenUpdateStore', () => {
  beforeEach(() => useSeenUpdateStore.setState(useSeenUpdateStore.getInitialState(), true))

  it('opening the list counts the newest update as seen', () => {
    state().show()
    expect(state()).toMatchObject({ open: true, seenId: UPDATES[0].id })
  })

  it('never goes back to an older update', () => {
    state().markSeen('2999-01-01')
    state().markSeen(UPDATES[0].id)
    expect(state().seenId).toBe('2999-01-01')
  })
})
