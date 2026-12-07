'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarCheck,
  LayoutDashboard,
  ArrowLeftRight,
  PiggyBank,
  BarChart3,
  Tags,
  Target,
  Settings,
  SplitSquareHorizontal,
  FileUp,
  Repeat,
  Package,
  Apple,
  Dumbbell,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { CharacterAvatar } from '@/components/character/CharacterAvatar'
import { DataManager } from '@/components/shared/DataManager'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { useXp } from '@/hooks/useXp'
import { levelTitle } from '@/lib/xp'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useAuthStore } from '@/store/useAuthStore'

const groupedNav = [
  {
    title: 'Finance',
    items: [
      { href: '/dashboard', label: 'แดชบอร์ด', icon: LayoutDashboard },
      { href: '/transactions', label: 'ธุรกรรม', icon: ArrowLeftRight },
      { href: '/recurring', label: 'รายการประจำ', icon: Repeat },
      { href: '/supplies', label: 'ของใช้', icon: Package },
      { href: '/today', label: 'แผนประจำวัน', icon: CalendarCheck },
      { href: '/nutrition', label: 'แคลอรี่ น้ำ & ออกกำลัง', icon: Apple },
      { href: '/workouts', label: 'ท่าออกกำลังกาย', icon: Dumbbell },
      { href: '/budgets', label: 'งบประมาณ', icon: PiggyBank },
      { href: '/reports', label: 'รายงาน', icon: BarChart3 },
      { href: '/goals', label: 'เป้าหมาย', icon: Target },
      { href: '/bill-split', label: 'แบ่งบิล & ยืม-คืน', icon: SplitSquareHorizontal },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/categories', label: 'หมวดหมู่', icon: Tags },
      { href: '/import', label: 'นำเข้าข้อมูล', icon: FileUp },
      { href: '/settings', label: 'ตั้งค่า', icon: Settings },
    ],
  },
]

export function Sidebar() {
  const pathname = usePathname() ?? ''
  const displayName = useSettingsStore((state) => state.displayName)
  const user = useAuthStore((state) => state.user)
  const { level } = useXp()

  const profileName = displayName.trim() || user?.email?.split('@')[0] || 'Quest Explorer'

  return (
    <aside
      className="flex h-full w-64 flex-col overflow-hidden bg-white dark:bg-slate-900 rounded-3xl border-2 border-[#becbb1] dark:border-slate-800 shadow-[0_8px_0_0_#e5e5e5] dark:shadow-[0_8px_0_0_#020617]"
    >
      {/* Brand Header */}
      <div className="p-6 flex items-center gap-3 flex-shrink-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--quest-primary)] bg-[var(--quest-primary-container)] text-white shadow-[0_3px_0_0_var(--quest-primary)]">
          <span className="text-xl">🦉</span>
        </div>
        <div className="min-w-0">
          <h1 className="font-quest-heading text-lg font-black tracking-tight text-[var(--quest-primary-container)] dark:text-[var(--quest-primary)] leading-tight">
            FinanceMe
          </h1>
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#6f7b64] dark:text-[#c2cfb4] leading-none mt-0.5">
            Money Quest
          </p>
        </div>
      </div>

      <div className="mx-5 h-0.5 bg-slate-100 dark:bg-slate-800/80 flex-shrink-0" />

      {/* Navigation Links */}
      <nav className="quest-scrollbar flex-1 space-y-6 overflow-y-auto px-4 py-6">
        {groupedNav.map((group) => (
          <div key={group.title} className="space-y-2">
            <p className="px-4 text-[10px] font-black text-[#3f4a36] uppercase tracking-widest opacity-60 dark:text-[#c2cfb4]">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map(({ href, label, icon: Icon }) => {
                const isActive = pathname === href || pathname.startsWith(`${href}/`)
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 rounded-2xl font-bold transition-all select-none',
                      isActive
                        ? 'bg-[var(--quest-primary-container)] text-white border-b-4 border-[var(--quest-primary)] shadow-sm transform active:translate-y-[2px] active:border-b-0'
                        : 'hover:bg-[#f4f3f3] dark:hover:bg-slate-800 text-[#3f4a36] dark:text-[#c2cfb4] hover:text-[var(--quest-primary-container)] dark:hover:text-[var(--quest-primary)]'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-[18px] w-[18px] flex-shrink-0 transition-colors',
                        isActive ? 'text-white' : 'text-[#6f7b64] dark:text-slate-500'
                      )}
                    />
                    <span className="truncate">{label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Profile Pin & Utilities */}
      <div className="flex-shrink-0 border-t-2 border-[#becbb1] dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 p-1">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <Link
              href="/character"
              aria-label="แต่งตัวละครของฉัน"
              className="w-9 h-9 rounded-full border-2 border-[var(--quest-primary-container)] overflow-hidden shrink-0 flex items-center justify-center bg-sky-100 dark:bg-slate-800"
            >
              <CharacterAvatar />
            </Link>
            <div className="overflow-hidden min-w-0">
              <p className="font-bold text-xs truncate text-slate-800 dark:text-white">{profileName}</p>
              <p className="truncate text-[9px] text-[#3f4a36] dark:text-[#c2cfb4] font-black opacity-60">
                Lv.{level} {levelTitle(level)}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <ThemeToggle />
          </div>
        </div>
        <div className="pt-0.5">
          <DataManager />
        </div>
      </div>
    </aside>
  )
}
