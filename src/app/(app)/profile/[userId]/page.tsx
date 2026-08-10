'use client'

import { useEffect, useState, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { User, Award, Calendar, CheckSquare, Clock, Shield, History } from 'lucide-react'
import { Profile, Task, PointsTransaction } from '@/types/database'

export default function UserProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params)
  const supabase = createClient()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [transactions, setTransactions] = useState<PointsTransaction[]>([])
  const [totalPoints, setTotalPoints] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadProfileData() {
      try {
        // Load profile row
        const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle()
        if (prof) setProfile(prof)

        // Load assigned tasks safely without crashing on inner join
        try {
          const { data: assigneeRows } = await supabase
            .from('task_assignees')
            .select('task_id')
            .eq('user_id', userId)

          if (assigneeRows && assigneeRows.length > 0) {
            const taskIds = assigneeRows.map((a) => a.task_id)
            const { data: taskData } = await supabase
              .from('tasks')
              .select('*')
              .in('id', taskIds)

            if (taskData) setTasks(taskData)
          }
        } catch (taskErr) {
          console.warn('Error fetching assigned tasks:', taskErr)
        }

        // Fetch points transactions safely
        try {
          const { data: pts } = await supabase
            .from('points_transactions')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })

          if (pts) {
            setTransactions(pts)
            const sum = pts.reduce((acc, curr) => acc + curr.points, 0)
            setTotalPoints(sum)
          }
        } catch (ptsErr) {
          console.warn('Error fetching points transactions:', ptsErr)
        }
      } catch (err) {
        console.error('Error loading user profile:', err)
      } finally {
        setLoading(false)
      }
    }

    loadProfileData()
  }, [userId])

  if (loading) {
    return <div className="text-center py-12 text-slate-400 font-medium">Loading user profile...</div>
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Profile Header Clay Card */}
      <div className="clay-card-indigo p-8 text-center space-y-4 relative overflow-hidden">
        <Avatar className="h-28 w-28 mx-auto ring-4 ring-indigo-500/40 clay-pill shadow-2xl">
          <AvatarImage src={profile?.avatar_url || ''} />
          <AvatarFallback className="bg-indigo-600 text-white font-extrabold text-3xl">
            {profile?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
          </AvatarFallback>
        </Avatar>

        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold text-white">{profile?.full_name || 'Family Member'}</h1>
          <Badge className="clay-badge bg-indigo-950 text-indigo-300 border-indigo-500/40 text-xs uppercase px-3 py-1 font-bold">
            Role: {profile?.role || 'Member'}
          </Badge>
        </div>

        <div className="pt-6 border-t border-slate-800/80 flex justify-around max-w-md mx-auto">
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-bold uppercase">Earned Points</span>
            <span className="text-2xl font-extrabold text-amber-400 flex items-center gap-1">
              <Award className="h-6 w-6" /> {totalPoints} pts
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-bold uppercase">Assigned Tasks</span>
            <span className="text-2xl font-extrabold text-indigo-300 flex items-center gap-1">
              <CheckSquare className="h-6 w-6" /> {tasks.length}
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-bold uppercase">Joined</span>
            <span className="text-sm font-extrabold text-slate-200 flex items-center gap-1 mt-1">
              <Calendar className="h-4 w-4 text-purple-400" />
              {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A'}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs View: Tasks & Points History */}
      <Tabs defaultValue="tasks" className="w-full space-y-4">
        <TabsList className="grid grid-cols-2 bg-slate-900/80 border border-slate-800 p-1.5 rounded-2xl h-auto">
          <TabsTrigger value="tasks" className="font-bold text-xs rounded-xl py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">
            Assigned Chores ({tasks.length})
          </TabsTrigger>
          <TabsTrigger value="points" className="font-bold text-xs rounded-xl py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">
            Points History ({transactions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-3">
          {tasks.length === 0 ? (
            <div className="clay-card p-12 text-center text-slate-400 space-y-2">
              <CheckSquare className="h-10 w-10 mx-auto text-slate-600" />
              <p className="text-sm font-medium">No tasks assigned to {profile?.full_name || 'user'} yet.</p>
            </div>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="clay-card p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-white">{task.title}</h3>
                  {task.due_date && (
                    <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                      <Clock className="h-3.5 w-3.5 text-indigo-400" /> Due {new Date(task.due_date).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <Badge className="clay-badge text-xs capitalize bg-indigo-950 text-indigo-300 border-indigo-800 font-bold">
                  {task.status}
                </Badge>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="points" className="space-y-3">
          {transactions.length === 0 ? (
            <div className="clay-card p-12 text-center text-slate-400 space-y-2">
              <History className="h-10 w-10 mx-auto text-slate-600" />
              <p className="text-sm font-medium">No points transactions recorded yet.</p>
            </div>
          ) : (
            transactions.map((tx) => (
              <div key={tx.id} className="clay-card p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center clay-pill">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">{tx.reason || 'Points awarded'}</h4>
                    <span className="text-[11px] text-slate-400">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <span className="font-extrabold text-amber-400 text-base">+{tx.points} pts</span>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
