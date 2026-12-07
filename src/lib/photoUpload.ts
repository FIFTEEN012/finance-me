import { NextResponse } from 'next/server'

/** Checks and limits shared by the routes that send a photo to Gemini. */

export const MAX_PHOTO_BYTES = 4 * 1024 * 1024
/** Photo reads allowed per signed-in user in each window, all kinds together. */
export const PHOTO_RATE_LIMIT = 10
export const PHOTO_RATE_WINDOW_MS = 10 * 60 * 1000

function actualImageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp'
  return null
}

/** The `image` field of `form` as bytes, or the response refusing it. */
export async function readPhotoUpload(
  form: FormData,
  missingMessage: string,
): Promise<{ bytes: Uint8Array; mimeType: string } | NextResponse> {
  const file = form.get('image')
  if (!(file instanceof File)) return NextResponse.json({ error: missingMessage }, { status: 400 })
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    return NextResponse.json({ error: 'รองรับเฉพาะ PNG, JPEG และ WebP' }, { status: 415 })
  }
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: 'รูปต้องมีขนาดไม่เกิน 4 MB' }, { status: 413 })
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const mimeType = actualImageType(bytes)
  if (!mimeType || mimeType !== file.type) {
    return NextResponse.json({ error: 'ข้อมูลไฟล์ไม่ตรงกับชนิดรูป' }, { status: 415 })
  }
  return { bytes, mimeType }
}
