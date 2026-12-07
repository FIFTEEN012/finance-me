'use client'

import { Sparkles, X } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { UPDATES, hasUnseen } from '@/lib/updates'
import { useSeenUpdateStore } from '@/store/useSeenUpdateStore'

/** The strip under the top bar, shown while the newest update has not been seen. */
export function WhatsNewBar() {
  const seenId = useSeenUpdateStore((s) => s.seenId)
  const markSeen = useSeenUpdateStore((s) => s.markSeen)
  const show = useSeenUpdateStore((s) => s.show)
  if (!hasUnseen(UPDATES, seenId)) return null
  const latest = UPDATES[0]

  return (
    <div
      role="region"
      aria-label="มีอะไรใหม่"
      className="flex shrink-0 items-center gap-2 border-b-2 border-[#becbb1] bg-[#eef7e4] px-4 py-1.5 text-xs text-slate-800 md:px-6 dark:border-[#3b4630] dark:bg-[#222b18] dark:text-white"
    >
      <Sparkles className="h-4 w-4 shrink-0 text-[var(--quest-primary)] dark:text-[var(--quest-primary-container)]" aria-hidden />
      <p className="line-clamp-2 min-w-0 flex-1">
        <span className="font-black">มีอะไรใหม่:</span> {latest.title}
      </p>
      <button
        onClick={show}
        className="shrink-0 cursor-pointer rounded-full border-2 border-[#becbb1] bg-white px-3 py-1 font-black text-[var(--quest-primary)] hover:bg-[#f4f3f3] dark:border-[#3b4630] dark:bg-[#1c2117] dark:text-[var(--quest-primary-container)]"
      >
        ดูเลย
      </button>
      <button
        onClick={() => markSeen(latest.id)}
        aria-label="ปิดแถบมีอะไรใหม่"
        className="shrink-0 cursor-pointer rounded-full p-1.5 text-[#6f7b64] hover:bg-black/5 dark:text-[#c2cfb4] dark:hover:bg-white/10"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

const formatDate = (date: string) => new Date(`${date}T00:00`).toLocaleDateString('th-TH', { dateStyle: 'long' })

/** Every update, newest first. */
export function WhatsNewDialog() {
  const open = useSeenUpdateStore((s) => s.open)
  const close = useSeenUpdateStore((s) => s.close)

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>มีอะไรใหม่</DialogTitle>
        </DialogHeader>
        {UPDATES.map((update) => (
          <section key={update.id} className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{formatDate(update.date)}</p>
            <h3 className="font-bold">{update.title}</h3>
            <ul className="list-disc space-y-1 pl-5">
              {update.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </DialogContent>
    </Dialog>
  )
}
