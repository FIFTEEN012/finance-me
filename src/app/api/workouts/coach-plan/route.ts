import { GoogleGenAI } from '@google/genai'
import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/server-auth'
import { checkRateLimit } from '@/lib/rateLimiter'
import { readCoachData } from '@/lib/coachData'
import { checkCoachPlan } from '@/lib/coachPlan'
import { COACH_FAILED_MESSAGE } from '@/lib/coachClient'
import { BUILDER_LABEL } from '@/lib/workoutBuilder'
import { coachAnswerJsonSchema, coachPrompt, coachRequestSchema } from '@/lib/coachPrompt'
import { addDays } from '@/lib/dates'
import { RECENT_SESSION_DAYS } from '@/lib/weeklyPlan'

export const runtime = 'nodejs'

/** Coach plans allowed per signed-in user in each window (spec #39: 5 a day). */
const RATE_LIMIT = 5
const RATE_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * The Coach drafts a Weekly Plan (ADR-0004). Signed-in users only. The server
 * reads the allowed data itself (age, weight, goal, recent Workout Sessions),
 * asks Gemini for a JSON plan, and the plan checker turns whatever comes back
 * into a valid Weekly Plan. `fallback` is true when the answer was unusable
 * and the builder made the whole week. Errors carry a generic message only.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'เข้าสู่ระบบเพื่อให้โค้ชจัดแผน' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }
  const parsed = coachRequestSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  const { choices, startDate } = parsed.data

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return NextResponse.json({ error: `โค้ชยังไม่พร้อมใช้งาน ใช้${BUILDER_LABEL}แทนได้` }, { status: 503 })

  const limit = checkRateLimit(`coach:${user.id}`, RATE_LIMIT, RATE_WINDOW_MS)
  if (!limit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))
    return NextResponse.json(
      { error: `ใช้โค้ชครบ ${RATE_LIMIT} ครั้งในวันนี้แล้ว ใช้${BUILDER_LABEL}แทนได้` },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    )
  }

  try {
    const { profile, sessions } = await readCoachData(user.id, addDays(startDate, -RECENT_SESSION_DAYS))
    const ai = new GoogleGenAI({ apiKey })
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: coachPrompt({ choices, startDate, profile, sessions }) }] }],
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: coachAnswerJsonSchema,
        maxOutputTokens: 8192,
      },
    })
    // A broken or empty answer is not an error: the checker fills the week with the builder.
    const weekly = checkCoachPlan(response.text ?? '', choices, sessions, startDate)
    return NextResponse.json({ weekly, fallback: weekly.source === 'builder' })
  } catch {
    return NextResponse.json({ error: COACH_FAILED_MESSAGE }, { status: 502 })
  }
}
