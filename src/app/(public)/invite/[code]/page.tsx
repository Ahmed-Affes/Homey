'use client'

import { useEffect, useState, use } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Loader2, UserPlus, Users, ArrowRight, AlertCircle, LogIn, UserCheck } from 'lucide-react'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Badge } from '@/components/ui/badge'
import { getSignupRoleLabel } from '@/lib/roles'
import type { InviteRole } from '@/lib/invites'
import { useTranslation } from '@/components/providers/I18nProvider'

interface InviteHousehold {
  id: string
  name: string
  invite_code: string
  owner_id: string | null
}

export default function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  const router = useRouter()
  const { t } = useTranslation()
  const supabase = createClient()
  const { setCurrentHousehold, setUserProfile, setMembers } = useHouseholdStore()

  const [household, setHousehold] = useState<InviteHousehold | null>(null)
  const [inviteRole, setInviteRole] = useState<InviteRole | null>(null)
  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null)
  const [isAlreadyMember, setIsAlreadyMember] = useState(false)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    async function fetchHouseholdAndUser() {
      if (!code) {
        setLoading(false)
        return
      }

      try {
        const cleanCode = decodeURIComponent(code).trim()
        const res = await fetch(`/api/invite/${encodeURIComponent(cleanCode)}`, { cache: 'no-store' })
        const json = await res.json()

        if (json.household) {
          setHousehold(json.household)
          if (json.inviteRole) setInviteRole(json.inviteRole)

          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            setCurrentUser(user)

            const { data: profile } = await supabase
              .from('profiles')
              .select('id')
              .eq('user_id', user.id)
              .maybeSingle()

            const { data: memberData } = await supabase
              .from('household_members')
              .select('id')
              .eq('household_id', json.household.id)
              .eq('user_id', user.id)
              .maybeSingle()

            if (memberData || json.household.owner_id === profile?.id) {
              setIsAlreadyMember(true)
            }
          }
        }
      } catch (err) {
        console.error('Error fetching invite household via API:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchHouseholdAndUser()
  }, [code, supabase])

  const handleJoin = async () => {
    if (!currentUser) {
      toast.info(t('invite.accountRequired'))
      router.push(`/login?redirectTo=/invite/${code}`)
      return
    }

    if (isAlreadyMember) {
      toast.error(t('invite.alreadyMember'))
      return
    }

    if (!household) return

    setJoining(true)
    try {
      const res = await fetch(`/api/invite/${encodeURIComponent(code)}`, { method: 'POST' })
      const json = await res.json()

      if (!res.ok || json.error) {
        toast.error(json.error || t('invite.failedJoin'))
        return
      }

      if (json.updatedProfile) setUserProfile(json.updatedProfile)
      if (json.members) setMembers(json.members)
      setCurrentHousehold(json.household || household)

      toast.success(t('invite.joined', { name: json.household?.name || household.name }))
      router.push('/dashboard')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('invite.failedJoin'))
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="flex items-center gap-2 text-slate-400 font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-teal-500" /> {t('invite.verifying')}
        </div>
      </div>
    )
  }

  return (
    <AuthLayout
      title={household ? t('invite.title') : t('invite.invalidTitle')}
      subtitle={household ? t('invite.subtitle', { name: household.name }) : t('invite.invalidSubtitle', { code })}
    >
      <div className="w-full studio-panel text-foreground shadow-2xl rounded-3xl p-6 text-center space-y-6 bg-card/95 border-border">
        <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/30 text-white">
          <Users className="h-8 w-8" />
        </div>

        {household ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-secondary/50 border border-border space-y-2">
              <span className="text-[10px] uppercase font-black tracking-wider text-teal-600 dark:text-teal-400">{t('invite.targetHousehold')}</span>
              <h3 className="text-xl font-extrabold">{household.name}</h3>
              {inviteRole ? (
                <Badge variant="secondary" className="text-xs capitalize">
                  {t('invite.joinAs', { role: getSignupRoleLabel(inviteRole) })}
                </Badge>
              ) : null}
            </div>

            {!currentUser && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-medium text-left flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-extrabold block">{t('invite.accountRequiredTitle')}</strong>
                  {t('invite.accountRequired')}
                </div>
              </div>
            )}

            {isAlreadyMember && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-medium text-left flex items-start gap-2.5">
                <UserCheck className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-extrabold block">{t('invite.alreadyMemberTitle')}</strong>
                  {t('invite.alreadyMemberDesc', { name: household.name })}
                </div>
              </div>
            )}

            {isAlreadyMember ? (
              <Button onClick={() => router.push('/dashboard')} className="w-full h-12 teal-btn-primary font-extrabold rounded-2xl gap-2">
                {t('invite.goDashboard')} <ArrowRight className="h-5 w-5" />
              </Button>
            ) : currentUser ? (
              <Button onClick={handleJoin} disabled={joining} className="w-full h-12 teal-btn-primary font-extrabold rounded-2xl gap-2">
                {joining ? <Loader2 className="h-5 w-5 animate-spin" /> : <><UserPlus className="h-5 w-5" /> {t('invite.acceptJoin')} <ArrowRight className="h-5 w-5" /></>}
              </Button>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Link href={`/login?redirectTo=/invite/${code}`} className="w-full">
                  <Button variant="outline" className="w-full h-11 font-extrabold rounded-2xl gap-2 text-xs">
                    <LogIn className="h-4 w-4" /> {t('invite.logInFirst')}
                  </Button>
                </Link>
                <Link href={`/register?redirectTo=/invite/${code}`} className="w-full">
                  <Button className="w-full h-11 teal-btn-primary font-extrabold rounded-2xl gap-2 text-xs">
                    <UserPlus className="h-4 w-4" /> {t('invite.createAccount')}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <Button onClick={() => router.push('/dashboard')} variant="outline" className="w-full h-12 font-bold rounded-2xl">
            {t('invite.goDashboard')}
          </Button>
        )}
      </div>
    </AuthLayout>
  )
}
