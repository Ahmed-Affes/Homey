'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Home, Loader2, UserPlus, Users, ArrowRight } from 'lucide-react'
import { Household } from '@/types/database'
import { AuthLayout } from '@/components/auth/AuthLayout'

export default function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  const router = useRouter()
  const supabase = createClient()

  const [household, setHousehold] = useState<Household | null>(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    async function fetchHousehold() {
      try {
        const { data } = await supabase
          .from('households')
          .select('*')
          .eq('invite_code', code)
          .single()

        if (data) setHousehold(data)
      } catch (err) {
        console.error(err)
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
        .insert({
          household_id: household.id,
          user_id: user.id,
          role: 'member',
        })

      if (memberError && !memberError.message.includes('unique constraint')) {
        toast.error(memberError.message)
        return
      }

      await supabase
        .from('profiles')
        .update({ household_id: household.id })
        .eq('user_id', user.id)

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
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" /> Verifying household invitation...
        </div>
      </div>
    )
  }

  return (
    <AuthLayout
      title={household ? `You're Invited!` : 'Invalid Invitation'}
      subtitle={household ? `Join "${household.name}" on Homey Family OS` : 'This invite code is invalid or expired.'}
    >
      <Card className="w-full clay-card text-slate-100 shadow-2xl rounded-3xl p-6 text-center space-y-6">
        <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center clay-badge shadow-indigo-500/40">
          <Users className="h-8 w-8 text-white" />
        </div>

        {household ? (
          <div className="space-y-4">
            <div className="clay-card-indigo p-4 rounded-2xl space-y-1">
              <span className="text-[10px] uppercase font-bold text-indigo-300">Target Household</span>
              <h3 className="text-xl font-extrabold text-white">{household.name}</h3>
              <span className="text-xs font-mono text-slate-300">Invite Code: {household.invite_code}</span>
            </div>

            <Button
              onClick={handleJoin}
              disabled={joining}
              className="w-full h-12 clay-btn-primary text-white font-bold rounded-2xl shadow-xl shadow-indigo-600/30 gap-2 text-base"
            >
              {joining ? <Loader2 className="h-5 w-5 animate-spin" /> : <><UserPlus className="h-5 w-5" /> Accept & Join Household <ArrowRight className="h-5 w-5" /></>}
            </Button>
          </div>
        ) : (
          <Button
            onClick={() => router.push('/dashboard')}
            variant="outline"
            className="w-full h-12 clay-btn-secondary text-slate-200 font-bold rounded-2xl"
          >
            Go to Dashboard
          </Button>
        )}
      </Card>
    </AuthLayout>
  )
}
