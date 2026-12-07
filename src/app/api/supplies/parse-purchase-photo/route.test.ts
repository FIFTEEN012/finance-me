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
import { POST as readFood } from '@/app/api/nutrition/parse-food-photo/route'
import { getCurrentUser } from '@/lib/server-auth'

const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])
const photo = () => new File([pngBytes], 'bag.png', { type: 'image/png' })

function request(file?: File, fields: Record<string, string> = {}) {
  const form = new FormData()
  if (file) form.append('image', file)
  for (const [key, value] of Object.entries(fields)) form.append(key, value)
  return new Request('http://localhost/api/supplies/parse-purchase-photo', { method: 'POST', body: form })
}

let userSeq = 0
function signInAsNewUser() {
  const id = `buyer-${++userSeq}`
  vi.mocked(getCurrentUser).mockResolvedValue({ id } as Awaited<ReturnType<typeof getCurrentUser>>)
}

const soap = { name: 'สบู่', quantity: 2, categoryId: 'c1', confidence: 'high' }
const reply = (...items: object[]) => generateContent.mockResolvedValue({ text: JSON.stringify({ items }) })
const promptSent = () => generateContent.mock.calls[0][0].contents[0].parts[0].text as string

describe('POST /api/supplies/parse-purchase-photo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.GEMINI_API_KEY = 'test-key'
    signInAsNewUser()
  })

  it('refuses without sign-in or key, and bad files, without calling Gemini', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null)
    expect((await POST(request(photo()))).status).toBe(401)
    expect((await POST(request())).status).toBe(400)
    expect((await POST(request(new File(['x'], 'a.txt', { type: 'text/plain' })))).status).toBe(415)
    expect((await POST(request(new File(['fake'], 'a.png', { type: 'image/png' })))).status).toBe(415)
    const oversized = new File([pngBytes, new Uint8Array(4 * 1024 * 1024)], 'huge.png', { type: 'image/png' })
    expect((await POST(request(oversized))).status).toBe(413)
    delete process.env.GEMINI_API_KEY
    expect((await POST(request(photo()))).status).toBe(503)
    expect(generateContent).not.toHaveBeenCalled()
  })

  it('returns the rows read from the photo', async () => {
    reply(soap)
    const response = await POST(request(photo(), { categories: JSON.stringify([{ id: 'c1', name: 'ของใช้' }]) }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ items: [soap] })
  })

  it('treats unreadable names and categories as empty lists', async () => {
    reply()
    const response = await POST(request(photo(), { names: 'not json', categories: '{"a":1}' }))
    expect(response.status).toBe(200)
  })

  it('sends at most 200 remembered names', async () => {
    reply()
    const names = Array.from({ length: 250 }, (_, i) => `item-${String(i + 1).padStart(3, '0')}`)
    await POST(request(photo(), { names: JSON.stringify(names) }))
    expect(promptSent()).toContain('item-200')
    expect(promptSent()).not.toContain('item-201')
  })

  it('drops a category the user does not have', async () => {
    reply({ ...soap, categoryId: 'made-up' })
    const body = await (await POST(request(photo(), { categories: JSON.stringify([{ id: 'c1', name: 'ของใช้' }]) }))).json()
    expect(body.items).toEqual([{ ...soap, categoryId: null }])
  })

  it('shares the photo limit with food photos', async () => {
    generateContent.mockResolvedValue({ text: '{"items":[]}' })
    for (let i = 0; i < 10; i++) expect((await readFood(request(photo()))).status).toBe(200)
    const limited = await POST(request(photo()))
    expect(limited.status).toBe(429)
    expect(limited.headers.get('Retry-After')).toBeTruthy()
  })

  it('explains Gemini failures in Thai', async () => {
    generateContent.mockRejectedValueOnce(new Error('network down'))
    expect((await POST(request(photo()))).status).toBe(502)
    generateContent.mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
    expect((await POST(request(photo()))).status).toBe(429)
  })
})
