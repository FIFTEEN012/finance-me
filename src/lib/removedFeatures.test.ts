import { describe, expect, it } from 'vitest'
import { clearRemovedFeatureStorage } from './removedFeatures'
import { memoryStorage } from '@/test/syncDevices'

const SEP = '\u0000'

describe('clearRemovedFeatureStorage', () => {
  it("removes the portfolio's leftover data from this browser and keeps everything else", () => {
    const storage = memoryStorage()
    storage.setItem('finance-investments', '{"state":{"holdings":[{"id":"h-1"}]},"version":0}')
    storage.setItem('finance-investments__synced_at', '1')
    storage.setItem('finance-investments__modified_at', '2')
    storage.setItem('finance-last-portfolio-snapshot', '2026-11-30')
    storage.setItem('finance-transactions', '{"state":{"transactions":[]},"version":0}')
    storage.setItem('finance-sync-refused', JSON.stringify([`investment-holding${SEP}h-1`, `supply${SEP}s-1`]))
    storage.setItem('finance-sync-uploaded-kinds', JSON.stringify(['supply', 'investment-holding', 'dividend']))
    const queue = [
      { kind: 'portfolio-snapshot', id: '2026-11-30', editedAt: '2026-11-30T00:00:00.000Z', data: {} },
      { kind: 'supply', id: 's-2', editedAt: '2026-11-30T00:00:00.000Z', data: { id: 's-2' } },
    ]
    storage.setItem('finance-sync-queue', JSON.stringify(queue))

    clearRemovedFeatureStorage(storage)

    expect(storage.dump()).toEqual({
      'finance-transactions': '{"state":{"transactions":[]},"version":0}',
      'finance-sync-refused': JSON.stringify([`supply${SEP}s-1`]),
      'finance-sync-uploaded-kinds': JSON.stringify(['supply']),
      'finance-sync-queue': JSON.stringify([queue[1]]),
    })
  })

  it('changes nothing on a browser without portfolio data', () => {
    const storage = memoryStorage()
    storage.setItem('finance-sync-queue', '[]')

    clearRemovedFeatureStorage(storage)

    expect(storage.dump()).toEqual({ 'finance-sync-queue': '[]' })
  })
})
