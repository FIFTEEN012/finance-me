import { beforeEach, describe, expect, it, vi } from 'vitest'

const generateContent = vi.hoisted(() => vi.fn())
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent }
  },
}))
vi.mock('@/lib/server-auth', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'test-user' })) }))

import { POST } from './route'
import { getCurrentUser } from '@/lib/server-auth'

const body = { ingredients: 'ไข่ ผักกาด', aim: 'lose', meal: 'lunch', kcal: 600, avoid: [] }
const request = (value: unknown) =>
  new Request('http://localhost/api/nutrition/fridge-dishes', { method: 'POST', body: JSON.stringify(value) })

let userSeq = 0
function signInAsNewUser() {
  const id = `cook-${++userSeq}`
  vi.mocked(getCurrentUser).mockResolvedValue({ id } as Awaited<ReturnType<typeof getCurrentUser>>)
}

const dishes = [{ name: 'ไข่ต้ม', ingredients: [{ name: 'ไข่', grams: 100, tableId: 'egg-boiled' }], steps: ['ต้ม'] }]
const reply = () => generateContent.mockResolvedValue({ text: JSON.stringify({ dishes }) })

describe('POST /api/nutrition/fridge-dishes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.GEMINI_API_KEY = 'test-key'
    signInAsNewUser()
  })

  it('refuses without sign-in, key or ingredients, without calling Gemini', async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null)
    expect((await POST(request(body))).status).toBe(401)
    expect((await POST(request({ ...body, ingredients: '' }))).status).toBe(400)
    delete process.env.GEMINI_API_KEY
    expect((await POST(request(body))).status).toBe(503)
    expect(generateContent).not.toHaveBeenCalled()
  })

  it('returns checked dishes', async () => {
    reply()
    const response = await POST(request(body))
    expect(response.status).toBe(200)
    const result = await response.json()
    expect(result.dishes).toHaveLength(1)
    expect(result.dishes[0].name).toBe('ไข่ต้ม')
    expect(result.dishes[0].kcal).toBeGreaterThan(100)
  })

  it('says so when AI fails or gives no usable dish', async () => {
    generateContent.mockRejectedValueOnce(new Error('secret detail'))
    const failed = await POST(request(body))
    expect(failed.status).toBe(502)
    expect(JSON.stringify(await failed.json())).not.toContain('secret')
    generateContent.mockResolvedValueOnce({ text: '{"dishes":[]}' })
    expect((await POST(request(body))).status).toBe(502)
  })

  it('stops after ten requests a day', async () => {
    reply()
    for (let i = 0; i < 10; i++) expect((await POST(request(body))).status).toBe(200)
    expect((await POST(request(body))).status).toBe(429)
  })
})
