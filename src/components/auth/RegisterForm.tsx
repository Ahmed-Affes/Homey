'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import {
  Loader2, Mail, Lock, User, ArrowRight, AlertCircle, RefreshCw, Sparkles, Crown,
} from 'lucide-react'
import {
  SIGNUP_ROLE_OPTIONS,
  getSignupRoleHint,
  getSignupRoleLabel,
  type SignupRole,
} from '@/lib/roles'
import { parseInviteRedirect, type InviteRole } from '@/lib/invites'

export function RegisterForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirectTo') || '/dashboard'
  const supabase = createClient()

  const loginHref = redirectTo !== '/dashboard'
    ? `/login?redirectTo=${encodeURIComponent(redirectTo)}`
    : '/login'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [signupRole, setSignupRole] = useState<SignupRole>('member')
  const [forcedInviteRole, setForcedInviteRole] = useState<InviteRole | null>(null)
  const [loadingInvite, setLoadingInvite] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [rateLimitError, setRateLimitError] = useState(false)

  const inviteToken = parseInviteRedirect(redirectTo)
  const effectiveRole = forcedInviteRole ?? signupRole

  useEffect(() => {
    if (!inviteToken) return
    setLoadingInvite(true)
    void (async () => {
      try {
        const res = await fetch(`/api/invite/${encodeURIComponent(inviteToken)}`)
        const json = await res.json()
        if (res.ok && json.inviteRole) {
          setForcedInviteRole(json.inviteRole)
          setSignupRole(json.inviteRole)
        }
      } catch {
        /* ignore */
      } finally {
        setLoadingInvite(false)
      }
    })()
  }, [inviteToken])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }
    setLoading(true)
    setRateLimitError(false)
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, role: effectiveRole, role_setup_complete: true },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      })
      if (error) {
        if (error.message.toLowerCase().includes('rate limit')) {
          setRateLimitError(true)
          toast.error('Email limit reached. Try Google sign-up or wait a bit.')
        } else if (error.message.toLowerCase().includes('already registered')) {
          toast.info('Account exists — redirecting to sign in...')
          setTimeout(() => router.push('/login'), 1500)
        } else {
          toast.error(error.message)
        }
      } else if (data.user) {
        if (data.session) {
          toast.success('Welcome to Homey!')
          router.push(redirectTo)
          router.refresh()
        } else {
          setEmailSent(true)
          toast.success('Check your inbox to confirm your account.')
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const handleResendEmail = async () => {
    setResending(true)
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}` },
      })
      if (error) toast.error(error.message)
      else toast.success('Confirmation email resent!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to resend')
    } finally {
      setResending(false)
    }
  }

  const handleGoogleSignUp = async () => {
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

  if (emailSent) {
    return (
      <div className="studio-panel p-6 text-center space-y-5">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center">
          <Mail className="h-7 w-7 text-indigo-500" />
        </div>
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 teal-badge text-[10px] font-medium px-2.5 py-0.5">
            <Sparkles className="h-3 w-3" /> Verify your email
          </span>
          <h3 className="text-xl font-semibold">Check your inbox</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            We sent a link to <span className="font-mono text-indigo-500">{email}</span>. Click it to activate your account.
          </p>
        </div>
        <div className="space-y-2">
          <Button onClick={handleResendEmail} disabled={resending} variant="outline" className="w-full h-10 rounded-lg gap-2 text-sm">
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><RefreshCw className="h-4 w-4" /> Resend email</>}
          </Button>
          <Link href={loginHref} className="block">
            <Button className="w-full h-10 teal-btn-primary rounded-lg text-sm">Go to sign in</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="studio-panel flex flex-col min-h-0 overflow-hidden">
      <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1 min-h-0">
        <Button variant="outline" onClick={handleGoogleSignUp} className="w-full h-9 rounded-lg gap-3 text-sm font-medium">
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          </svg>
          Continue with Google
        </Button>

        {rateLimitError && (
          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Email limit reached — use Google for instant access.
          </div>
        )}

        <div className="relative flex items-center justify-center">
          <div className="border-t border-border w-full" />
          <span className="bg-card px-3 text-[10px] uppercase font-medium tracking-wider text-muted-foreground whitespace-nowrap">or email</span>
          <div className="border-t border-border w-full" />
        </div>

        <form id="register-form" onSubmit={handleRegister} className="space-y-2.5">
          <div className="space-y-1">
            <Label className="text-xs font-medium">Full name</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
              <Input type="text" required placeholder="Alex Morgan" value={fullName} onChange={(e) => setFullName(e.target.value)} className="pl-9 h-9 rounded-lg" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
              <Input type="email" required placeholder="alex@family.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9 h-9 rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-xs font-medium">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
                <Input type="password" required placeholder="Min. 6 chars" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9 h-9 rounded-lg" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Confirm</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
                <Input
                  type="password"
                  required
                  placeholder="Repeat password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-9 h-9 rounded-lg"
                  aria-invalid={confirmPassword.length > 0 && password !== confirmPassword}
                />
              </div>
            </div>
          </div>
          {confirmPassword.length > 0 && password !== confirmPassword && (
            <p className="text-[11px] text-destructive -mt-1">Passwords do not match.</p>
          )}
          <div className="space-y-1">
            <Label className="text-xs font-medium">Your role in the family</Label>
            {forcedInviteRole ? (
              <div className="h-9 rounded-lg border border-border bg-secondary/50 flex items-center px-3 text-sm font-medium">
                {getSignupRoleLabel(forcedInviteRole)}
                <span className="ml-2 text-[10px] text-muted-foreground">(set by invite link)</span>
              </div>
            ) : (
              <Select value={signupRole} onValueChange={(val) => val && setSignupRole(val as SignupRole)} disabled={loadingInvite}>
                <SelectTrigger className="h-9 rounded-lg">
                  <SelectValue placeholder="Select your role">{getSignupRoleLabel(signupRole)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SIGNUP_ROLE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span>{opt.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              {getSignupRoleHint(effectiveRole)}
            </p>
            {!forcedInviteRole && (
              <p className="text-[10px] text-muted-foreground leading-relaxed flex items-start gap-1.5">
                <Crown className="h-3 w-3 text-amber-500 shrink-0 mt-0.5" />
                <span><strong className="text-foreground font-medium">Parent</strong> (household lead) is assigned automatically when you create a new household on the dashboard.</span>
              </p>
            )}
          </div>
        </form>

        <p className="text-center text-xs text-muted-foreground pt-1">
          Already have an account?{' '}
          <Link href={loginHref} className="text-indigo-500 font-medium hover:underline">Sign in</Link>
        </p>
      </div>

      <div className="shrink-0 p-4 sm:p-5 pt-3 border-t border-border/60 bg-card/95 backdrop-blur-sm">
        <Button type="submit" form="register-form" disabled={loading} className="w-full h-10 teal-btn-primary font-semibold rounded-lg gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create account <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </div>
    </div>
  )
}
