'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Loader2, Mail, Lock, User, ArrowRight, CheckCircle2, AlertCircle, RefreshCw, Sparkles, ShieldCheck } from 'lucide-react'
import { UserRole } from '@/types/database'

export function RegisterForm() {
  const router = useRouter()
  const supabase = createClient()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('member')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [rateLimitError, setRateLimitError] = useState(false)

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setRateLimitError(false)

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      })

      if (error) {
        if (error.message.toLowerCase().includes('rate limit')) {
          setRateLimitError(true)
          toast.error('Supabase hourly email limit reached. Please use Google OAuth or try again later.')
        } else if (error.message.toLowerCase().includes('already registered')) {
          toast.info('An account with this email already exists! Redirecting to sign in...')
          setTimeout(() => router.push('/login'), 1500)
        } else {
          toast.error(error.message)
        }
      } else if (data.user) {
        if (data.session) {
          toast.success('Account created! Welcome to Homey.')
          router.push('/dashboard')
          router.refresh()
        } else {
          setEmailSent(true)
          toast.success('Verification email sent! Please check your inbox.')
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Registration failed')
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
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      })
      if (error) {
        toast.error(error.message)
      } else {
        toast.success('Confirmation email resent! Please check your inbox.')
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to resend confirmation email')
    } finally {
      setResending(false)
    }
  }

  const handleGoogleSignUp = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      })
      if (error) toast.error(error.message)
    } catch (err: any) {
      toast.error(err.message || 'Google OAuth failed')
    }
  }

  if (emailSent) {
    return (
      <Card className="w-full linear-card p-6 text-center space-y-6 border-slate-200 dark:border-slate-800">
        <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
          <div className="absolute inset-0 bg-indigo-500/20 rounded-full animate-ping pointer-events-none" />
          <div className="h-16 w-16 rounded-2xl bg-indigo-600 flex items-center justify-center text-white relative z-10 shadow-lg">
            <Mail className="h-8 w-8 animate-bounce" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full teal-badge text-[10px] font-extrabold uppercase tracking-widest">
            <Sparkles className="h-3 w-3 text-indigo-500 dark:text-indigo-400" /> Awaiting Email Verification
          </div>
          <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">Check Your Inbox</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto font-medium">
            We sent a secure confirmation link to <span className="text-indigo-500 dark:text-indigo-400 font-mono font-bold">{email}</span>. Please click the link to activate your account.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-left space-y-2 text-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 block">Next Steps:</span>
          <div className="space-y-1.5 text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-2">
              <span className="h-5 w-5 rounded-full bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 text-[11px] font-bold flex items-center justify-center">1</span>
              <span>Open your email client and locate the email from Homey</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-5 w-5 rounded-full bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 text-[11px] font-bold flex items-center justify-center">2</span>
              <span>Click <strong>Confirm Your Account</strong> to log in automatically</span>
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <Button
            onClick={handleResendEmail}
            disabled={resending}
            variant="outline"
            className="w-full h-11 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs gap-2"
          >
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><RefreshCw className="h-4 w-4 text-indigo-500 dark:text-indigo-400" /> Resend Confirmation Email</>}
          </Button>

          <Link href="/login" className="block">
            <Button className="w-full h-11 teal-btn-primary text-white font-bold rounded-xl text-xs">
              Go to Sign In Page
            </Button>
          </Link>
        </div>
      </Card>
    )
  }

  return (
    <Card className="w-full linear-card border-slate-200 dark:border-slate-800 p-1">
      <CardContent className="space-y-4 pt-5 pb-4 px-5">
        <Button
          variant="outline"
          onClick={handleGoogleSignUp}
          className="w-full border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white h-11 rounded-xl font-bold flex items-center justify-center gap-3 transition-all text-xs sm:text-sm"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
          </svg>
          Continue with Google
        </Button>

        {rateLimitError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
            <span>Supabase hourly email limit reached. Use Google OAuth above for instant access!</span>
          </div>
        )}

        <div className="relative flex items-center justify-center my-3">
          <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
          <span className="bg-white dark:bg-slate-900 px-3 text-[10px] uppercase font-extrabold tracking-widest text-slate-400 rounded-full whitespace-nowrap shrink-0">
            OR EMAIL
          </span>
          <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
        </div>

        <form onSubmit={handleRegister} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <Input
                type="text"
                required
                placeholder="Alex Morgan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-10 h-11 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl font-medium text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Email Address</Label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <Input
                type="email"
                required
                placeholder="alex@family.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-11 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl font-medium text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              <Input
                type="password"
                required
                placeholder="Minimum 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-11 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl font-medium text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Household Role</Label>
            <Select value={role} onValueChange={(val) => val && setRole(val as UserRole)}>
              <SelectTrigger className="w-full h-11 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl">
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">Owner (Create & manage household)</SelectItem>
                <SelectItem value="admin">Parent / Admin</SelectItem>
                <SelectItem value="member">Adult / Member</SelectItem>
                <SelectItem value="child">Child / Teen (Limited access)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 teal-btn-primary text-white font-bold rounded-xl shadow-lg gap-2 mt-2 text-xs sm:text-sm"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Create Account <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-slate-200 dark:border-slate-800 py-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
        Already have an account?{' '}
        <Link href="/login" className="text-indigo-500 dark:text-indigo-400 font-extrabold hover:underline ml-1">
          Sign In →
        </Link>
      </CardFooter>
    </Card>
  )
}
