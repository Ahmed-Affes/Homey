'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Home, Loader2, UserPlus, CheckCircle2 } from 'lucide-react'
import { Household } from '@/types/database'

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
        toast.info('Please sign in or register first')
        router.push(`/login?redirectTo=/invite/${code}`)
        return
      }

      if (!household) return

      // Insert into household_members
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

      // Update profile household_id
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
        <div className="flex items-center gap-2 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Verifying invite code...
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-slate-900/90 border-slate-800 text-slate-100 shadow-2xl backdrop-blur-xl rounded-2xl text-center">
        <CardHeader className="space-y-2">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Home className="h-6 w-6 text-white" />
          </div>
          <CardTitle className="text-2xl font-extrabold text-white">
            {household ? `Join "${household.name}"` : 'Invalid Invite Code'}
          </CardTitle>
          <CardDescription className="text-slate-400 text-xs">
            {household
              ? `You've been invited to join ${household.name} on Homey!`
              : 'This invitation code is expired or invalid.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {household ? (
            <Button
              onClick={handleJoin}
              disabled={joining}
              className="w-full h-11 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 gap-2"
            >
              {joining ? <Loader2 className="h-5 w-5 animate-spin" /> : <><UserPlus className="h-5 w-5" /> Accept & Join Household</>}
            </Button>
          ) : (
            <Button
              onClick={() => router.push('/dashboard')}
              variant="outline"
              className="w-full h-11 border-slate-700 bg-slate-800 text-slate-200"
            >
              Go to Dashboard
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
