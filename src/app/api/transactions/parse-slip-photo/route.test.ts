import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const generateContent = vi.hoisted(() => vi.fn())
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent }
  },
}))
vi.mock('@/lib/server-auth', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'test-user' })) }))

import { POST } from './route'
import { getCurrentUser } from '@/lib/server-auth'

const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])
const photo = () => new File([pngBytes], 'slip.png', { type: 'image/png' })

function request(file?: File, fields: Record<string, string> = {}) {
  const form = new FormData()
  if (file) form.append('image', file)
  for (const [key, value] of Object.entries(fields)) form.append(key, value)
  return new Request('http://localhost/api/transactions/parse-slip-photo', { method: 'POST', body: form })
}

let userSeq = 0
function signInAsNewUser() {
  const id = `payer-${++userSeq}`
  vi.mocked(getCurrentUser).mockResolvedValue({ id } as Awaited<ReturnType<typeof getCurrentUser>>)
}

const reading = { amount: 120, date: '2026-12-05', name: 'ร้านกาแฟ', categoryId: 'c1' }
const reply = (value: object) => generateContent.mockResolvedValue({ text: JSON.stringify(value) })
const categories = JSON.stringify([{ id: 'c1', name: 'อาหาร' }])

describe('POST /api/transactions/parse-slip-photo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.GEMINI_API_KEY = 'test-key'
    signInAsNewUser()
  })

  it('refuses without sign-in or key, and bad files, without calling Gemini', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null)
    expect((await POST(request(photo()))).status).toBe(401)
    expect((await POST(request())).status).toBe(400)
    expect((await POST(request(new File(['fake'], 'a.png', { type: 'image/png' })))).status).toBe(415)
    delete process.env.GEMINI_API_KEY
    expect((await POST(request(photo()))).status).toBe(503)
    expect(generateContent).not.toHaveBeenCalled()
  })

  it('returns what was read, without account numbers', async () => {
    reply({ ...reading, name: 'นายสมชาย xxx-x-x1234-x', accountNumber: '123-4-56789-0' })
    const response = await POST(request(photo(), { categories }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ...reading, name: 'นายสมชาย' })
  })

  it('drops a category the user does not have', async () => {
    reply({ ...reading, categoryId: 'made-up' })
    expect((await (await POST(request(photo(), { categories }))).json()).categoryId).toBeNull()
  })

  it('limits how often one user can read photos', async () => {
    reply(reading)
    for (let i = 0; i < 10; i++) expect((await POST(request(photo()))).status).toBe(200)
    expect((await POST(request(photo()))).status).toBe(429)
  })

  it('says so when Gemini fails or is out of quota', async () => {
    generateContent.mockRejectedValueOnce(new Error('boom'))
    expect((await POST(request(photo()))).status).toBe(502)
    generateContent.mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
    expect((await POST(request(photo()))).status).toBe(429)
  })
})
