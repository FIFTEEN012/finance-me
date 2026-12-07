'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { LOGIN_PATH, loginUrlFor } from '@/lib/signInGate'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { BottomNav } from './BottomNav'
import { WhatsNewBar, WhatsNewDialog } from './WhatsNew'
import { LevelUnlockTracker } from '@/components/character/LevelUnlockTracker'
import { QuickEntry, QuickEntryButton } from '@/components/quick-entry/QuickEntry'
import { QuickEntryFoodDialog } from '@/components/quick-entry/QuickEntryFoodDialog'
import { QuickEntrySupplyDialog } from '@/components/quick-entry/QuickEntrySupplyDialog'
import { QuickEntryHealthDialogs } from '@/components/quick-entry/QuickEntryHealthDialogs'
import { GlobalSearch } from '@/components/shared/GlobalSearch'
import { OnboardingWizard } from '@/components/shared/OnboardingWizard'
import { PwaRegister } from '@/components/shared/PwaRegister'
import { ThemeApplier } from '@/components/shared/ThemeApplier'
import { useBudgetAlert } from '@/hooks/useBudgetAlert'
import { useRecurringTransactions } from '@/hooks/useRecurringTransactions'
import { useHydrated } from '@/hooks/useHydrated'
import { useOnboardingStore } from '@/store/useOnboardingStore'
import { clearRemovedFeatureStorage } from '@/lib/removedFeatures'
import { authClient } from '@/lib/auth-client'
import { useRecordSync } from '@/lib/sync/appEngine'
import { ensureLocalDataBelongsTo } from '@/lib/localOwner'
import { useAuthStore } from '@/store/useAuthStore'
import { cn } from '@/lib/utils'

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // The login page stands alone: no navigation, no data, no sync.
  if (pathname === LOGIN_PATH) return <>{children}</>
  return <SignedInShell>{children}</SignedInShell>
}

/**
 * The app itself, for signed-in users only. The proxy already sends signed-out
 * visitors to the login page; this also covers a session that ends while the
 * app is open, showing nothing until the user signs in again.
 */
function SignedInShell({ children }: { children: React.ReactNode }) {
  useBudgetAlert()

  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const signedIn = !!session?.user
  useEffect(() => {
    if (isPending || signedIn) return
    router.replace(loginUrlFor(window.location.pathname + window.location.search))
  }, [isPending, signedIn, router])
  // The record sync (useRecordSync) claims Guest Data left in this browser
  // for the user before anything else syncs.
  useEffect(() => {
    if (isPending) return
    const auth = useAuthStore.getState()
    auth.setUser(session?.user ?? null)
    auth.setLoading(false)
  }, [session, isPending])
  // Persisted stores hydrate from localStorage when created; signed in,
  // recurring rules generate only after each record sync.
  useRecurringTransactions(!isPending, !!session?.user)
  useRecordSync(session?.user?.id, ensureLocalDataBelongsTo)

  // Removed features' data left in this browser.
  useEffect(() => {
    try {
      clearRemovedFeatureStorage(localStorage)
    } catch {
      // storage unavailable: nothing to clear
    }
  }, [])

  const hydrated = useHydrated()
  const onboardingCompleted = useOnboardingStore((state) => state.completed)
  const pathname = usePathname()
  const isDashboard = pathname === '/dashboard'

  if (!signedIn) {
    return <div className="flex h-screen items-center justify-center bg-[var(--quest-background)]" aria-busy="true" />
  }

  return (
    <div
      className={cn(
        "app-bg flex h-screen overflow-hidden bg-gradient-to-b from-green-50/30 via-slate-50/50 to-white dark:bg-slate-950 dark:from-slate-950 dark:via-slate-900/40 dark:to-slate-950/70",
        isDashboard ? "forest-shell" : "quest-shell"
      )}
    >
      <div className="hidden p-4 pr-0 lg:flex lg:shrink-0 xl:p-6 xl:pr-0">
        <Sidebar />
      </div>

      <div
        className={cn(
          "app-content flex min-w-0 flex-1 flex-col overflow-hidden",
          isDashboard ? "forest-page" : "quest-page"
        )}
      >
        <Topbar />
        {hydrated && <WhatsNewBar />}
        <main
          className="flex-1 overflow-y-auto px-4 py-6 pb-28 lg:px-8 lg:py-8 lg:pb-28"
        >
          <div
            className="mx-auto w-full max-w-6xl"
          >
            {hydrated ? (
              children
            ) : (
              <div className="space-y-6 animate-pulse">
                <div className="h-8 w-48 rounded-xl bg-gray-200 dark:bg-white/[0.04]" />
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                  {[1, 2, 3].map((key) => (
                    <div key={key} className="h-28 rounded-2xl bg-gray-200 dark:bg-white/[0.04]" />
                  ))}
                </div>
                <div className="h-56 rounded-2xl bg-gray-200 dark:bg-white/[0.04]" />
                <div className="h-56 rounded-2xl bg-gray-200 dark:bg-white/[0.04]" />
              </div>
            )}
          </div>
        </main>
      </div>

      <BottomNav />
      <QuickEntryButton />

      <QuickEntry />
      <QuickEntryFoodDialog />
      <QuickEntrySupplyDialog />
      <QuickEntryHealthDialogs />
      <GlobalSearch />
      <WhatsNewDialog />
      {hydrated && !onboardingCompleted && <OnboardingWizard />}
      <PwaRegister />
      <ThemeApplier />
      {hydrated && <LevelUnlockTracker />}
    </div>
  )
}
