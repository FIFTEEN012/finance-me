import { beforeEach, describe, expect, it } from 'vitest'
import { useCharacterStore } from '@/store/useCharacterStore'
import { COLOR_SLOTS, DEFAULT_LOOK, WARDROBE, WARDROBE_CATEGORIES, resolveLook } from './character'

describe('resolving a Character', () => {
  it('is the default when nothing was chosen', () => {
    expect(resolveLook({})).toEqual(DEFAULT_LOOK)
    expect(resolveLook(null)).toEqual(DEFAULT_LOOK)
    expect(resolveLook('nonsense')).toEqual(DEFAULT_LOOK)
  })

  it('keeps known parts and colours', () => {
    expect(resolveLook({ hair: 'pony', skin: 2, hat: 'cap' })).toEqual({ ...DEFAULT_LOOK, hair: 'pony', skin: 2, hat: 'cap' })
  })

  it('draws the default for an unknown part or colour', () => {
    expect(resolveLook({ hat: 'crown', top: 42, skin: 99, hairColor: -1, topColor: 1.5 })).toEqual(DEFAULT_LOOK)
  })
})

describe('the wardrobe', () => {
  it('has a category for every part and colour the Character has', () => {
    const covered = WARDROBE_CATEGORIES.flatMap((c) => [c.part, c.color]).filter(Boolean).sort()
    expect(covered).toEqual(Object.keys(DEFAULT_LOOK).sort())
  })

  it('offers every default among its choices', () => {
    for (const [part, items] of Object.entries(WARDROBE)) {
      expect(items.map((i) => i.id)).toContain(DEFAULT_LOOK[part as keyof typeof WARDROBE])
    }
    for (const [slot, colors] of Object.entries(COLOR_SLOTS)) {
      expect(colors[DEFAULT_LOOK[slot as keyof typeof COLOR_SLOTS]]).toBeDefined()
    }
  })
})

describe('choosing', () => {
  beforeEach(() => useCharacterStore.setState(useCharacterStore.getInitialState(), true))

  it('saves the choice', () => {
    useCharacterStore.getState().choose('hair', 'pony')
    useCharacterStore.getState().choose('skin', 3)
    expect(resolveLook(useCharacterStore.getState().character)).toMatchObject({ hair: 'pony', skin: 3 })
  })

  it('keeps what a newer app version stored, even though it is not drawn', () => {
    useCharacterStore.setState({ character: { hat: 'crown', highestLevel: 10 } })
    useCharacterStore.getState().choose('hair', 'bob')
    expect(useCharacterStore.getState().character).toEqual({ hat: 'crown', highestLevel: 10, hair: 'bob' })
  })
})
