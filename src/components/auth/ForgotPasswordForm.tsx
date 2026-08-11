'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Loader2, Mail, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'

export function ForgotPasswordForm() {
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirectTo') || '/login'
  const supabase = createClient()

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      })
      if (error) throw error
      setSent(true)
      toast.success('Password reset link sent!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to send reset email')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div className="w-full studio-panel p-5 sm:p-6 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-indigo-500/10 flex items-center justify-center">
          <CheckCircle2 className="h-6 w-6 text-indigo-500" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">Check your email</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            We sent a password reset link to <span className="font-mono text-indigo-500">{email}</span>.
            Click the link to set a new password.
          </p>
        </div>
        <Link href={redirectTo.startsWith('/login') ? redirectTo : '/login'}>
          <Button variant="outline" className="w-full h-10 rounded-lg gap-2 text-sm">
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full studio-panel p-5 sm:p-6 space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Email address</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
            <Input
              type="email"
              required
              placeholder="alex@family.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-9 h-10 rounded-lg"
            />
          </div>
          <p className="text-[10px] text-muted-foreground">
            We&apos;ll email you a secure link to reset your password.
          </p>
        </div>

        <Button type="submit" disabled={loading} className="w-full h-10 teal-btn-primary font-semibold rounded-lg gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send reset link <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </form>

      <Link href={redirectTo.startsWith('/login') ? redirectTo : '/login'} className="block">
        <Button variant="ghost" className="w-full h-9 rounded-lg gap-2 text-xs text-muted-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Button>
      </Link>
    </div>
  )
}
