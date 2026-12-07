import { GoogleGenAI } from '@google/genai'
import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/server-auth'
import { checkRateLimit } from '@/lib/rateLimiter'
import { checkMenuAnswer, mealPlanJsonSchema, mealPlanPrompt, mealPlanRequestSchema } from '@/lib/mealPlanAi'

export const runtime = 'nodejs'

/** AI meal plans allowed per signed-in user in each window. */
const RATE_LIMIT = 5
const RATE_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * AI picks 7 days of dishes from the list sent, by id only. Whatever comes back
 * is checked into a valid week. Errors carry a generic message only.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'เข้าสู่ระบบเพื่อให้ AI จัดเมนู' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }
  const parsed = mealPlanRequestSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return NextResponse.json({ error: 'AI ยังไม่พร้อมใช้งาน' }, { status: 503 })

  const limit = checkRateLimit(`meal-plan:${user.id}`, RATE_LIMIT, RATE_WINDOW_MS)
  if (!limit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))
    return NextResponse.json(
      { error: `ใช้ AI จัดเมนูครบ ${RATE_LIMIT} ครั้งในวันนี้แล้ว` },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    )
  }

  try {
    const ai = new GoogleGenAI({ apiKey })
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: mealPlanPrompt(parsed.data) }] }],
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: mealPlanJsonSchema,
        maxOutputTokens: 4096,
      },
    })
    return NextResponse.json({ menu: checkMenuAnswer(response.text ?? '', parsed.data) })
  } catch {
    return NextResponse.json({ error: 'AI จัดเมนูไม่สำเร็จ' }, { status: 502 })
  }
}
