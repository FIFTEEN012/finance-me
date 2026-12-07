import { preparePhoto } from '@/lib/foodPhotoClient'
import { slipFrom, type SlipReading } from '@/lib/slipPhoto'

/** Server route that reads a transfer slip or receipt. The photo is not stored. */
export const SLIP_PHOTO_ROUTE = '/api/transactions/parse-slip-photo'

/** What the photo says. Throws an Error with a Thai message on any failure. */
export async function readSlipPhoto(
  file: File,
  input: { categories: { id: string; name: string }[]; today: string },
  signal?: AbortSignal,
): Promise<SlipReading> {
  const form = new FormData()
  form.append('image', await preparePhoto(file))
  form.append('categories', JSON.stringify(input.categories))
  const response = await fetch(SLIP_PHOTO_ROUTE, { method: 'POST', body: form, signal })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'อ่านรูปไม่สำเร็จ')
  return slipFrom(result, input.today)
}
