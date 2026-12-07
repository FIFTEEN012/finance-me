'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut, Loader2, Shirt, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CharacterAvatar } from '@/components/character/CharacterAvatar'
import { useAuthStore } from '@/store/useAuthStore'
import { useSeenUpdateStore } from '@/store/useSeenUpdateStore'
import { signOutOfThisDevice } from '@/lib/signOut'
import { LOGIN_PATH } from '@/lib/signInGate'
import { cn } from '@/lib/utils'

interface UserMenuProps {
  triggerClassName?: string
  menuContentClassName?: string
}

export function UserMenu({ triggerClassName, menuContentClassName }: UserMenuProps) {
  const user = useAuthStore((state) => state.user)
  const router = useRouter()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      if (await signOutOfThisDevice()) {
        toast.success('ออกจากระบบเรียบร้อยแล้ว')
        router.replace(LOGIN_PATH)
      }
    } catch {
      toast.error('ไม่สามารถออกจากระบบได้')
    } finally {
      setLoggingOut(false)
    }
  }

  // The app is only shown signed in; nothing to offer before the user is known.
  if (!user) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          title="บัญชีผู้ใช้"
          aria-label="บัญชีผู้ใช้"
          className={cn(
            'flex items-center justify-center h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-[#becbb1] bg-sky-100 hover:ring-2 hover:ring-emerald-400 dark:border-[#3b4630] dark:bg-slate-800 transition-all cursor-pointer',
            triggerClassName
          )}
        >
          <CharacterAvatar />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className={cn('w-56 p-1.5', menuContentClassName)}>
          <div className="px-3 py-2 border-b border-gray-100 dark:border-white/[0.06]">
            <p className="text-xs font-bold text-gray-800 dark:text-white/90 truncate">
              {user.name || 'ผู้ใช้งาน'}
            </p>
            <p className="text-[11px] text-gray-400 dark:text-white/40 truncate">
              {user.email}
            </p>
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => router.push('/character')} className="gap-2 cursor-pointer">
            <Shirt className="w-3.5 h-3.5" />
            ตัวละครของฉัน
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => useSeenUpdateStore.getState().show()} className="gap-2 cursor-pointer">
            <Sparkles className="w-3.5 h-3.5" />
            มีอะไรใหม่
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={handleLogout}
            disabled={loggingOut}
            className="gap-2 text-red-500 focus:text-red-600 focus:bg-red-50 dark:text-red-400 dark:focus:bg-red-500/10 cursor-pointer"
          >
            {loggingOut ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5" />
            )}
            ออกจากระบบ
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

    </>
  )
}
