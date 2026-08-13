'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Loader2, ArrowRight, Crown } from 'lucide-react'
import {
  SIGNUP_ROLE_OPTIONS,
  getSignupRoleHint,
  getSignupRoleLabel,
  isSignupRole,
  needsRoleSetup,
  type SignupRole,
} from '@/lib/roles'
import { parseInviteRedirect, type InviteRole } from '@/lib/invites'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'

export function RoleSetupForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = searchParams.get('next') || '/dashboard'
  const supabase = createClient()
  const { setUserProfile } = useHouseholdStore()

  const [signupRole, setSignupRole] = useState<SignupRole>('member')
  const [forcedInviteRole, setForcedInviteRole] = useState<InviteRole | null>(null)
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)

  const inviteToken = parseInviteRedirect(next)

  useEffect(() => {
    async function loadProfile() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.replace(`/login?redirectTo=${encodeURIComponent('/onboarding/role')}`)
          return
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()

        if (!needsRoleSetup(profile, user.user_metadata)) {
          router.replace(next.startsWith('/') ? next : '/dashboard')
          return
        }

        if (profile && isSignupRole(profile.role)) {
          setSignupRole(profile.role)
        } else if (isSignupRole(user.user_metadata?.role)) {
          setSignupRole(user.user_metadata.role)
        }
        if (profile) setUserProfile(profile)

        if (inviteToken) {
          const res = await fetch(`/api/invite/${encodeURIComponent(inviteToken)}`)
          const json = await res.json()
          if (res.ok && json.inviteRole) {
            setForcedInviteRole(json.inviteRole)
            setSignupRole(json.inviteRole)
          }
        }
      } finally {
        setChecking(false)
      }
    }
    loadProfile()
  }, [router, next, setUserProfile])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/profile/setup-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: forcedInviteRole ?? signupRole }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save your role')

      if (json.profile) setUserProfile(json.profile)
      toast.success('Welcome to Homey!')
      router.push(next.startsWith('/') ? next : '/dashboard')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save your role')
    } finally {
      setLoading(false)
    }
  }

  if (checking) {
    return (
      <div className="studio-panel p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-500" /> Loading your account...
      </div>
    )
  }

  return (
    <div className="studio-panel p-5 sm:p-6 space-y-5">
      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground leading-relaxed">
          Tell us who you are in the family so permissions and your roster profile are set correctly.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Your role in the family</Label>
          {forcedInviteRole ? (
            <div className="h-10 rounded-lg border border-border bg-secondary/50 flex items-center px-3 text-sm font-medium">
              {getSignupRoleLabel(forcedInviteRole)}
              <span className="ml-2 text-[10px] text-muted-foreground">(set by invite link)</span>
            </div>
          ) : (
            <Select value={signupRole} onValueChange={(val) => val && setSignupRole(val as SignupRole)}>
              <SelectTrigger className="h-10 rounded-lg">
                <SelectValue placeholder="Select your role">{getSignupRoleLabel(signupRole)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {SIGNUP_ROLE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            {getSignupRoleHint(forcedInviteRole ?? signupRole)}
          </p>
          {!forcedInviteRole && (
            <p className="text-[10px] text-muted-foreground leading-relaxed flex items-start gap-1.5">
              <Crown className="h-3 w-3 text-amber-500 shrink-0 mt-0.5" />
              <span>
                <strong className="text-foreground font-medium">Parent</strong> (household lead) is assigned automatically when you create a new household on the dashboard.
              </span>
            </p>
          )}
        </div>

        <Button type="submit" disabled={loading} className="w-full h-10 teal-btn-primary font-semibold rounded-lg gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Continue to Homey <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </form>
    </div>
  )
}
