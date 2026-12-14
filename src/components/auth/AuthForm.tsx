'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { LogIn, UserPlus, Mail, Lock, Loader2, Eye, EyeOff, User } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient } from '@/lib/auth-client'
import { ensureLocalDataBelongsTo } from '@/lib/localOwner'
import { SIGNUP_ENABLED } from '@/lib/signupConfig'
import { getAppSyncEngine } from '@/lib/sync/appEngine'
import { useAuthStore, type AuthUser } from '@/store/useAuthStore'

/**
 * After a sign-in or sign-up: the local data becomes this user's (Guest Data
 * left in this browser is uploaded once by the sync engine, another account's
 * data is cleared), then one sync so their User Data is here on arrival.
 */
async function claimAndSync(user: AuthUser) {
  useAuthStore.getState().setUser(user)
  ensureLocalDataBelongsTo(user.id)
  await getAppSyncEngine().sync()
}

const schema = z.object({
  name:     z.string().optional(),
  email:    z.string().email('อีเมลไม่ถูกต้อง'),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'),
})
type FormValues = z.infer<typeof schema>

interface Props {
  /** Called once the user is signed in and their User Data has synced. */
  onSignedIn: () => void
}

export function AuthForm({ onSignedIn }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const toggle = () => { setMode((m) => m === 'login' ? 'signup' : 'login'); reset() }

  const onSubmit = async (data: FormValues) => {
    setLoading(true)
    try {
      const res = mode === 'login'
        ? await authClient.signIn.email({ email: data.email, password: data.password })
        : await authClient.signUp.email({
            email: data.email,
            password: data.password,
            name: data.name?.trim() || data.email.split('@')[0],
          })

      if (res.data?.user) {
        await claimAndSync(res.data.user)
        toast.success(mode === 'login' ? 'เข้าสู่ระบบสำเร็จ' : 'สมัครสมาชิกสำเร็จ')
        onSignedIn()
        return
      }
      throw new Error(
        res.error?.message || (mode === 'login' ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : 'ไม่สามารถสมัครสมาชิกได้'),
      )
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {mode === 'signup' && (
        <div>
          <Label htmlFor="auth-name" className="mb-1.5 block text-sm">ชื่อที่ใช้แสดง</Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--quest-outline)]" aria-hidden />
            <Input id="auth-name" {...register('name')} type="text" placeholder="เช่น มะนาว หรือ ต้น" className="pl-9" autoComplete="name" />
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="auth-email" className="mb-1.5 block text-sm">อีเมล</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--quest-outline)]" aria-hidden />
          <Input
            id="auth-email"
            {...register('email')}
            type="email"
            placeholder="you@example.com"
            className={`pl-9 ${errors.email ? 'border-red-400' : ''}`}
            autoComplete="email"
          />
        </div>
        {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
      </div>

      <div>
        <Label htmlFor="auth-password" className="mb-1.5 block text-sm">รหัสผ่าน</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--quest-outline)]" aria-hidden />
          <Input
            id="auth-password"
            {...register('password')}
            type={showPw ? 'text' : 'password'}
            placeholder={mode === 'signup' ? 'อย่างน้อย 6 ตัวอักษร' : '••••••••'}
            className={`pl-9 pr-10 ${errors.password ? 'border-red-400' : ''}`}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--quest-outline)] hover:text-[var(--quest-primary)]"
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
      </div>

      <Button
        type="submit"
        disabled={loading}
        className="w-full gap-2 bg-[var(--quest-primary-container)] text-white hover:bg-[var(--quest-primary)]"
      >
        {loading
          ? <Loader2 className="h-4 w-4 animate-spin" />
          : mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
        {loading ? 'กำลังดำเนินการ...' : mode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
      </Button>

      {SIGNUP_ENABLED ? (
        <p className="text-center text-xs text-[var(--quest-outline)]">
          {mode === 'login' ? 'ยังไม่มีบัญชี?' : 'มีบัญชีอยู่แล้ว?'}{' '}
          <button type="button" onClick={toggle} className="font-bold text-[var(--quest-primary)] hover:underline dark:text-[var(--quest-primary-container)]">
            {mode === 'login' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
          </button>
        </p>
      ) : (
        <p className="text-center text-xs text-[var(--quest-outline)]">
          ขณะนี้ปิดรับสมัครสมาชิกใหม่ชั่วคราว
        </p>
      )}
    </form>
  )
}
