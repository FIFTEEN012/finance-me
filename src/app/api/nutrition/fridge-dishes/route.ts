import { GoogleGenAI } from '@google/genai'
import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/server-auth'
import { checkRateLimit } from '@/lib/rateLimiter'
import { checkFridgeAnswer, fridgeJsonSchema, fridgePrompt, fridgeRequestSchema } from '@/lib/fridgeDishes'

export const runtime = 'nodejs'

/** AI dish suggestions allowed per signed-in user in each window. */
const RATE_LIMIT = 10
const RATE_WINDOW_MS = 24 * 60 * 60 * 1000

/** Dishes to cook from the ingredients the user typed. Errors carry a generic message only. */
export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'เข้าสู่ระบบเพื่อให้ AI คิดเมนู' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }
  const parsed = fridgeRequestSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return NextResponse.json({ error: 'AI ยังไม่พร้อมใช้งาน' }, { status: 503 })

  const limit = checkRateLimit(`fridge-dishes:${user.id}`, RATE_LIMIT, RATE_WINDOW_MS)
  if (!limit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))
    return NextResponse.json(
      { error: `ใช้ AI คิดเมนูครบ ${RATE_LIMIT} ครั้งในวันนี้แล้ว` },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    )
  }

  try {
    const ai = new GoogleGenAI({ apiKey })
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: fridgePrompt(parsed.data) }] }],
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: fridgeJsonSchema,
        maxOutputTokens: 4096,
      },
    })
    const dishes = checkFridgeAnswer(response.text ?? '', parsed.data)
    if (dishes.length === 0) return NextResponse.json({ error: 'AI คิดเมนูไม่สำเร็จ ลองใหม่อีกครั้ง' }, { status: 502 })
    return NextResponse.json({ dishes })
  } catch {
    return NextResponse.json({ error: 'AI คิดเมนูไม่สำเร็จ ลองใหม่อีกครั้ง' }, { status: 502 })
  }
}
