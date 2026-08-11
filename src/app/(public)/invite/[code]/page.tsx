'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Home, Loader2, UserPlus, Users, ArrowRight } from 'lucide-react'
import { Household } from '@/types/database'
import { AuthLayout } from '@/components/auth/AuthLayout'

export default function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  const router = useRouter()
  const supabase = createClient()
  const { setCurrentHousehold, setUserProfile } = useHouseholdStore()

  const [household, setHousehold] = useState<Household | null>(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    async function fetchHousehold() {
      if (!code) {
        setLoading(false)
        return
      }

      try {
        const cleanCode = decodeURIComponent(code).trim()

        const { data, error } = await supabase
          .from('households')
          .select('*')
          .ilike('invite_code', cleanCode)
          .maybeSingle()

        if (data) setHousehold(data)
      } catch (err) {
        console.error('Error fetching invite household:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchHousehold()
  }, [code])

  const handleJoin = async () => {
    setJoining(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        toast.info('Please sign in or register to join this household')
        router.push(`/login?redirectTo=/invite/${code}`)
        return
      }

      if (!household) return

      const { error: memberError } = await supabase
        .from('household_members')
        .upsert({
          household_id: household.id,
          user_id: user.id,
          role: 'member',
        }, { onConflict: 'household_id,user_id' })

      if (memberError && !memberError.message.includes('unique constraint')) {
        toast.error(memberError.message)
        return
      }

      const { data: updatedProfile } = await supabase
        .from('profiles')
        .update({ household_id: household.id, role: 'member' })
        .eq('user_id', user.id)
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
      <Card className="w-full studio-panel text-slate-900 dark:text-slate-100 shadow-2xl rounded-3xl p-6 text-center space-y-6 bg-white/90 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800">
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

            <Button
              onClick={handleJoin}
              disabled={joining}
              className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-xl gap-2 text-base"
            >
              {joining ? <Loader2 className="h-5 w-5 animate-spin" /> : <><UserPlus className="h-5 w-5" /> Accept & Join Household <ArrowRight className="h-5 w-5" /></>}
            </Button>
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
