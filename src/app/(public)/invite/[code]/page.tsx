'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Home, Loader2, UserPlus, Users, ArrowRight, AlertCircle, LogIn, UserCheck } from 'lucide-react'
import { Household } from '@/types/database'
import { AuthLayout } from '@/components/auth/AuthLayout'
import Link from 'next/link'

export default function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  const router = useRouter()
  const supabase = createClient()
  const { setCurrentHousehold, setUserProfile } = useHouseholdStore()

  const [household, setHousehold] = useState<Household | null>(null)
  const [currentUser, setCurrentUser] = useState<any | null>(null)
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

        const { data: houseData } = await supabase
          .from('households')
          .select('*')
          .ilike('invite_code', cleanCode)
          .maybeSingle()

        if (houseData) {
          setHousehold(houseData)

          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            setCurrentUser(user)

            // Check if user is already a member of this household
            const { data: memberData } = await supabase
              .from('household_members')
              .select('id')
              .eq('household_id', houseData.id)
              .eq('user_id', user.id)
              .maybeSingle()

            if (memberData || houseData.owner_id === user.id) {
              setIsAlreadyMember(true)
            }
          }
        }
      } catch (err) {
        console.error('Error fetching invite household:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchHouseholdAndUser()
  }, [code])

  const handleJoin = async () => {
    if (!currentUser) {
      toast.info('You must have a Homey account before accepting an invitation.')
      router.push(`/login?redirectTo=/invite/${code}`)
      return
    }

    if (isAlreadyMember) {
      toast.error('You cannot accept an invitation to a household you are already in.')
      return
    }

    if (!household) return

    setJoining(true)
    try {
      const { error: memberError } = await supabase
        .from('household_members')
        .upsert({
          household_id: household.id,
          user_id: currentUser.id,
          role: 'member',
        }, { onConflict: 'household_id,user_id' })

      if (memberError && !memberError.message.includes('unique constraint')) {
        toast.error(memberError.message)
        return
      }

      const { data: updatedProfile } = await supabase
        .from('profiles')
        .update({ household_id: household.id, role: 'member' })
        .eq('user_id', currentUser.id)
        .select()
        .single()

      if (updatedProfile) {
        setUserProfile(updatedProfile)
      }

      setCurrentHousehold(household)

      toast.success(`Successfully joined ${household.name}!`)
      router.push('/dashboard')
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to join household')
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="flex items-center gap-2 text-slate-400 font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-teal-500" /> Verifying household invitation...
        </div>
      </div>
    )
  }

  return (
    <AuthLayout
      title={household ? `You're Invited!` : 'Invalid Invitation'}
      subtitle={household ? `Join "${household.name}" on Homey Family OS` : `This invite code (${code}) is invalid or expired.`}
    >
      <Card className="w-full studio-panel text-slate-900 dark:text-slate-100 shadow-2xl rounded-3xl p-6 text-center space-y-6 bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-800">
        <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/30 text-white">
          <Users className="h-8 w-8" />
        </div>

        {household ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[10px] uppercase font-black tracking-wider text-teal-600 dark:text-teal-400">TARGET HOUSEHOLD</span>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">{household.name}</h3>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 block font-bold">Invite Code: {household.invite_code}</span>
            </div>

            {/* Account Requirement Warning / Notice */}
            {!currentUser && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-medium text-left flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-extrabold block text-amber-900 dark:text-amber-200">Account Required</strong>
                  You must have a Homey account before accepting this invitation. Please log in to your account or create a new one first.
                </div>
              </div>
            )}

            {/* Already Member Notice */}
            {isAlreadyMember && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-medium text-left flex items-start gap-2.5">
                <UserCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-extrabold block text-emerald-900 dark:text-emerald-200">Already a Member</strong>
                  You are already a member of <strong>{household.name}</strong>. You cannot send or accept an invitation to yourself!
                </div>
              </div>
            )}

            {isAlreadyMember ? (
              <Button
                onClick={() => router.push('/dashboard')}
                className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-xl gap-2 text-base"
              >
                Go to Dashboard <ArrowRight className="h-5 w-5" />
              </Button>
            ) : currentUser ? (
              <Button
                onClick={handleJoin}
                disabled={joining}
                className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-xl gap-2 text-base"
              >
                {joining ? <Loader2 className="h-5 w-5 animate-spin" /> : <><UserPlus className="h-5 w-5" /> Accept & Join Household <ArrowRight className="h-5 w-5" /></>}
              </Button>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Link href={`/login?redirectTo=/invite/${code}`} className="w-full">
                  <Button variant="outline" className="w-full h-11 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-extrabold rounded-2xl gap-2 text-xs">
                    <LogIn className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Log In First
                  </Button>
                </Link>
                <Link href={`/register?redirectTo=/invite/${code}`} className="w-full">
                  <Button className="w-full h-11 teal-btn-primary text-white font-extrabold rounded-2xl shadow-md gap-2 text-xs">
                    <UserPlus className="h-4 w-4" /> Create Account
                  </Button>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <Button
            onClick={() => router.push('/dashboard')}
            variant="outline"
            className="w-full h-12 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-2xl"
          >
            Go to Dashboard
          </Button>
        )}
      </Card>
    </AuthLayout>
  )
}
