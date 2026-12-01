import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/server-auth', () => ({
  getCurrentUser: vi.fn(async () => null),
}))

import { GET } from './route'

describe('/api/exchange-rates GET', () => {
  it('answers 401 when not signed in, without fetching rates', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const response = await GET()
    expect(response.status).toBe(401)
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})
