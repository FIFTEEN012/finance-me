'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AuthForm } from '@/components/auth/AuthForm'
import { afterSignIn } from '@/lib/signInGate'

function LoginCard() {
  const router = useRouter()
  const next = useSearchParams().get('next')

  return (
    <AuthForm onSignedIn={() => router.replace(afterSignIn(next))} />
  )
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--quest-background)] px-4 py-10">
      <div className="w-full max-w-sm rounded-3xl border-2 border-b-4 border-[var(--quest-outline-variant)] bg-[var(--quest-surface)] p-6 text-[var(--quest-foreground)]">
        <div className="mb-6 text-center">
          <div className="text-4xl" aria-hidden>🦉</div>
          <h1 className="mt-2 text-xl font-black text-[var(--quest-primary)] dark:text-[var(--quest-primary-container)]">
            FinanceMe
          </h1>
          <p className="mt-1 text-sm text-[var(--quest-muted)]">เข้าสู่ระบบเพื่อใช้งาน</p>
        </div>
        <Suspense fallback={<div className="h-64" />}>
          <LoginCard />
        </Suspense>
      </div>
    </main>
  )
}
