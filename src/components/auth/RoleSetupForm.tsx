'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { needsRoleSetup } from '@/lib/roles'
import { parseInviteRedirect } from '@/lib/invites'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'

/** Auto-assign Parent by default, or the role from an invite link — no manual picker */
export function RoleSetupForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = searchParams.get('next') || '/dashboard'
  const supabase = createClient()
  const { setUserProfile } = useHouseholdStore()
  const [error, setError] = useState<string | null>(null)

  const inviteToken = parseInviteRedirect(next)

  useEffect(() => {
    async function autoSetupRole() {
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

        const res = await fetch('/api/profile/setup-role', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inviteToken: inviteToken || undefined,
          }),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || 'Failed to set up your account')

        if (json.profile) setUserProfile(json.profile)
        toast.success('Welcome to Homey!')
        router.push(next.startsWith('/') ? next : '/dashboard')
        router.refresh()
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to set up your account')
      }
    }
    void autoSetupRole()
  }, [router, next, inviteToken, setUserProfile, supabase])

  if (error) {
    return (
      <div className="studio-panel p-6 text-center space-y-3">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    )
  }

  return (
    <div className="studio-panel p-8 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      <p>Setting up your account…</p>
    </div>
  )
}
