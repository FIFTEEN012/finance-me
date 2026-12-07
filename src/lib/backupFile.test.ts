import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { countItems } from './backupFile'

const move = { moveId: 'squat', sets: 3, count: 12, restSeconds: 60 }

describe('countItems', () => {
  it('counts the Moves of the active Workout Plan and the draft', () => {
    const stats = countItems({
      'finance-workout-plan': {
        state: {
          active: { plan: { activity: 'weights', moves: [move, move, move] }, startedAt: '', done: [] },
          draft: { activity: 'weights', moves: [move, move] },
        },
      },
    })
    expect(stats.workoutPlan).toBe(5)
  })

  it('counts no Workout Plan Moves when there is no active plan or draft', () => {
    expect(countItems({ 'finance-workout-plan': { state: { active: null, draft: null } } }).workoutPlan).toBe(0)
    expect(countItems({}).workoutPlan).toBe(0)
  })
})

describe('backup file and the removed portfolio', () => {
  let data: Map<string, string>

  beforeEach(() => {
    vi.resetModules()
    data = new Map()
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, String(v)),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
      key: (i: number) => Array.from(data.keys())[i] ?? null,
      get length() {
        return data.size
      },
    }
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', { localStorage: storage })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const portfolio = {
    state: { holdings: [{ id: 'h-1', name: 'SCB' }], orders: [], dividends: [], portfolioSnapshots: [] },
    version: 0,
  }
  const tx = { id: '11111111-1111-4111-8111-111111111111', amount: 50, type: 'expense', date: '2026-11-30' }

  it('exports no portfolio section, even when this browser still holds one', async () => {
    data.set('finance-investments', JSON.stringify(portfolio))
    data.set('finance-transactions', JSON.stringify({ state: { transactions: [tx] }, version: 0 }))
    let written: Blob | undefined
    vi.stubGlobal('document', { createElement: () => ({ click() {} }) })
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      written = blob as Blob
      return 'blob:backup'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const { downloadBackup } = await import('./backupFile')

    downloadBackup()

    const file = JSON.parse(await written!.text())
    expect(file.stores).not.toHaveProperty('finance-investments')
    expect(file.stores['finance-transactions'].state.transactions).toEqual([tx])
  })

  it('imports the Marathon Plan of a backup and queues it for the other devices', async () => {
    const plan = { raceDay: '2027-02-28', distance: 'half', level: 'beginner', runWeekdays: [2, 4, 0] }
    const file = JSON.stringify({
      version: 2,
      stores: { 'finance-marathon-plan': { state: { plan }, version: 0 } },
    })
    const { parseBackup, importBackup } = await import('./backupFile')
    const { useMarathonPlanStore } = await import('@/store/useMarathonPlanStore')

    await importBackup(parseBackup(file)!)

    expect(useMarathonPlanStore.getState().plan).toEqual(plan)
    expect(JSON.parse(data.get('finance-sync-queue') ?? '[]')).toEqual([
      expect.objectContaining({ kind: 'marathon-plan', data: { plan } }),
    ])
  })

  it('imports an old backup that has a portfolio section, skipping that section', async () => {
    const old = JSON.stringify({
      version: 2,
      exportedAt: '2026-11-01T00:00:00.000Z',
      stores: {
        'finance-investments': portfolio,
        'finance-transactions': { state: { transactions: [tx] }, version: 0 },
      },
    })
    const { parseBackup, importBackup, backupStoreCount } = await import('./backupFile')
    const { useTransactionStore } = await import('@/store/useTransactionStore')

    const backup = parseBackup(old)!
    expect(backupStoreCount(backup)).toBe(1)
    await importBackup(backup)

    expect(useTransactionStore.getState().transactions.map((t) => t.id)).toEqual([tx.id])
    expect(data.has('finance-investments')).toBe(false)
    expect(data.get('finance-sync-queue') ?? '').not.toMatch(/investment|dividend|portfolio/)
  })
})
