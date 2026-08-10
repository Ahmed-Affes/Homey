'use client'

import { useEffect, useState, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { User, Award, Calendar } from 'lucide-react'
import { Profile } from '@/types/database'

export default function UserProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params)
  const supabase = createClient()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [totalPoints, setTotalPoints] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadProfile() {
      try {
        const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', userId).single()
        if (prof) setProfile(prof)

        const { data: pts } = await supabase.from('points_transactions').select('points').eq('user_id', userId)
        if (pts) {
          const sum = pts.reduce((acc, curr) => acc + curr.points, 0)
          setTotalPoints(sum)
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadProfile()
  }, [userId])

  if (loading) {
    return <div className="text-center py-12 text-slate-400">Loading user profile...</div>
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Card className="p-8 bg-slate-900/90 border-slate-800 rounded-3xl text-center shadow-2xl space-y-4">
        <Avatar className="h-24 w-24 mx-auto ring-4 ring-indigo-500/30">
          <AvatarImage src={profile?.avatar_url || ''} />
          <AvatarFallback className="bg-indigo-600 text-white font-bold text-2xl">
            {profile?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
          </AvatarFallback>
        </Avatar>

        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-white">{profile?.full_name}</h1>
          <Badge variant="outline" className="text-xs capitalize border-indigo-500/40 text-indigo-300">
            Role: {profile?.role || 'Member'}
          </Badge>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-around">
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-medium">Earned Points</span>
            <span className="text-xl font-bold text-amber-400 flex items-center gap-1">
              <Award className="h-5 w-5" /> {totalPoints} pts
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-medium">Joined</span>
            <span className="text-sm font-semibold text-slate-200 flex items-center gap-1">
              <Calendar className="h-4 w-4 text-indigo-400" />
              {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A'}
            </span>
          </div>
        </div>
      </Card>
    </div>
  )
}
