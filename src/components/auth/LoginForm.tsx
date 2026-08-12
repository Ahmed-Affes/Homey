'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Loader2, Mail, Lock, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type AuthMode = 'password' | 'magic'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirectTo') || '/dashboard'
  const urlError = searchParams.get('error')
  const supabase = createClient()

  useEffect(() => {
    if (urlError) {
      toast.error(decodeURIComponent(urlError))
    }
    const hash = window.location.hash.replace(/^#/, '')
    if (!hash) return
    const params = new URLSearchParams(hash)
    const description = params.get('error_description')
    if (description) {
      toast.error(decodeURIComponent(description.replace(/\+/g, ' ')))
    }
  }, [urlError])

  const [mode, setMode] = useState<AuthMode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [magicSent, setMagicSent] = useState(false)

  const registerHref = redirectTo !== '/dashboard'
    ? `/register?redirectTo=${encodeURIComponent(redirectTo)}`
    : '/register'

  const forgotHref = redirectTo !== '/dashboard'
    ? `/forgot-password?redirectTo=${encodeURIComponent(`/login?redirectTo=${encodeURIComponent(redirectTo)}`)}`
    : '/forgot-password'

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          toast.error('Invalid email or password. Please check your details.')
        } else if (error.message.includes('Email not confirmed')) {
          toast.error('Please confirm your email before signing in.')
        } else {
          toast.error(error.message)
        }
      } else {
        toast.success('Welcome back to Homey!')
        router.push(redirectTo)
        router.refresh()
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to sign in')
    } finally {
      setLoading(false)
    }
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      })
      if (error) throw error
      setMagicSent(true)
      toast.success('Magic link sent! Check your inbox.')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to send magic link')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}` },
      })
      if (error) toast.error(error.message)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Google OAuth failed')
    }
  }

  if (magicSent) {
    return (
      <div className="w-full studio-panel p-5 sm:p-6 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-indigo-500/10 flex items-center justify-center">
          <CheckCircle2 className="h-6 w-6 text-indigo-500" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">Check your email</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            We sent a one-time sign-in link to <span className="font-mono text-indigo-500">{email}</span>.
          </p>
        </div>
        <Button variant="outline" onClick={() => setMagicSent(false)} className="w-full h-10 rounded-lg text-sm">
          Use a different method
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full studio-panel p-5 sm:p-6 space-y-4">
      <Button variant="outline" onClick={handleGoogleLogin} className="w-full h-10 rounded-lg gap-3 text-sm font-medium">
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        </svg>
        Continue with Google
      </Button>

      <div className="relative flex items-center justify-center">
        <div className="border-t border-border w-full" />
        <span className="bg-card px-3 text-[10px] uppercase font-medium tracking-wider text-muted-foreground whitespace-nowrap">or email</span>
        <div className="border-t border-border w-full" />
      </div>

      {/* Mode tabs */}
      <div className="flex p-1 rounded-lg bg-secondary/60 border border-border/60">
        <button
          type="button"
          onClick={() => setMode('password')}
          className={cn(
            'flex-1 py-1.5 text-xs font-medium rounded-md transition-colors',
            mode === 'password' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
          )}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => setMode('magic')}
          className={cn(
            'flex-1 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1',
            mode === 'magic' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
          )}
        >
          <Sparkles className="h-3 w-3" /> Magic link
        </button>
      </div>

      {mode === 'password' ? (
        <form onSubmit={handleEmailLogin} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
              <Input type="email" required placeholder="alex@family.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9 h-10 rounded-lg" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Password</Label>
              <Link href={forgotHref} className="text-[10px] text-indigo-500 font-medium hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
              <Input type="password" required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9 h-10 rounded-lg" />
            </div>
          </div>

          <Button type="submit" disabled={loading} className="w-full h-10 teal-btn-primary font-semibold rounded-lg gap-2 mt-1">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleMagicLink} className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
              <Input type="email" required placeholder="alex@family.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9 h-10 rounded-lg" />
            </div>
            <p className="text-[10px] text-muted-foreground">We&apos;ll email you a one-time sign-in link — no password needed.</p>
          </div>
          <Button type="submit" disabled={loading} className="w-full h-10 teal-btn-primary font-semibold rounded-lg gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send magic link <Sparkles className="h-4 w-4" /></>}
          </Button>
        </form>
      )}

      <p className="text-center text-xs text-muted-foreground pt-2 border-t border-border">
        Don&apos;t have an account?{' '}
        <Link href={registerHref} className="text-indigo-500 font-medium hover:underline">Create one</Link>
      </p>
    </div>
  )
}
