import { beforeEach, describe, expect, it } from 'vitest'
import { useCharacterStore } from '@/store/useCharacterStore'
import {
  COLOR_SLOTS,
  DEFAULT_LOOK,
  WARDROBE,
  WARDROBE_CATEGORIES,
  highestLevelOf,
  resolveLook,
  unlockLevel,
  unlockedLevel,
} from './character'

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
    expect(resolveLook({ hat: 'tiara', top: 42, skin: 99, hairColor: -1, topColor: 1.5 })).toEqual(DEFAULT_LOOK)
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
    useCharacterStore.setState({ character: { hat: 'tiara', highestLevel: 10 } })
    useCharacterStore.getState().choose('hair', 'bob')
    expect(useCharacterStore.getState().character).toEqual({ hat: 'tiara', highestLevel: 10, hair: 'bob' })
  })
})

describe('unlocking Wardrobe Items by Level', () => {
  const special = {
    hoodie: ['top', 2], curly: ['hair', 2], beanie: ['hat', 2], tote: ['bag', 2],
    wink: ['face', 3], sport: ['bottom', 3], sun: ['glasses', 3],
    dumpling: ['hair', 4], boots: ['shoes', 4],
    overalls: ['top', 5], piggy: ['bag', 5],
    grad: ['hat', 6], crown: ['hat', 10],
  } as const

  it('locks each special item until its Level', () => {
    for (const [id, [part, level]] of Object.entries(special)) {
      expect(WARDROBE[part].map((i) => i.id)).toContain(id)
      expect(unlockLevel(part, id)).toBe(level)
    }
  })

  it('has every other item open from the start, and the default look is open', () => {
    const specials = Object.entries(special).map(([id, [part]]) => `${part}.${id}`)
    for (const [part, items] of Object.entries(WARDROBE)) {
      for (const item of items) {
        if (!specials.includes(`${part}.${item.id}`)) expect(unlockLevel(part as keyof typeof WARDROBE, item.id)).toBe(0)
      }
    }
    for (const [part, id] of Object.entries(DEFAULT_LOOK)) {
      if (typeof id === 'string') expect(unlockLevel(part as keyof typeof WARDROBE, id)).toBe(0)
    }
  })

  it('reads the highest Level reached, one when it is missing or not a Level', () => {
    expect(highestLevelOf({ highestLevel: 7 })).toBe(7)
    for (const bad of [{}, null, 'x', { highestLevel: 0 }, { highestLevel: -3 }, { highestLevel: 2.5 }, { highestLevel: '9' }]) {
      expect(highestLevelOf(bad)).toBe(1)
    }
  })

  it('unlocks by the higher of the highest Level reached and the Level now', () => {
    expect(unlockedLevel({ highestLevel: 5 }, 1)).toBe(5)
    expect(unlockedLevel({ highestLevel: 2 }, 4)).toBe(4)
    expect(unlockedLevel({}, 1)).toBe(1)
  })
})

describe('reaching a Level', () => {
  beforeEach(() => useCharacterStore.setState(useCharacterStore.getInitialState(), true))

  it('keeps the highest Level, never lowering it', () => {
    const { reachLevel } = useCharacterStore.getState()
    reachLevel(4)
    reachLevel(2)
    expect(highestLevelOf(useCharacterStore.getState().character)).toBe(4)
    reachLevel(6)
    expect(highestLevelOf(useCharacterStore.getState().character)).toBe(6)
  })

  it('writes nothing for Level 1, which every user has', () => {
    useCharacterStore.getState().reachLevel(1)
    expect(useCharacterStore.getState().character).toEqual({})
  })

  it('keeps the chosen parts', () => {
    useCharacterStore.getState().choose('hair', 'pony')
    useCharacterStore.getState().reachLevel(3)
    expect(useCharacterStore.getState().character).toEqual({ hair: 'pony', highestLevel: 3 })
  })
})
