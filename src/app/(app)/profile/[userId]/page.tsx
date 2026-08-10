'use client'

import { useEffect, useState, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { User, Award, CheckSquare, Clock, History, Trophy, Crown, Sparkles, TrendingUp, Medal } from 'lucide-react'
import { Profile, Task, PointsTransaction } from '@/types/database'

interface LeaderboardMember {
  profile: Profile
  points: number
  completedTasks: number
  rank: number
}

export default function UserProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params)
  const supabase = createClient()
  const { currentHousehold, members } = useHouseholdStore()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [transactions, setTransactions] = useState<PointsTransaction[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardMember[]>([])
  const [userRank, setUserRank] = useState<number | null>(null)
  const [totalPoints, setTotalPoints] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadProfileData() {
      try {
        const { data: prof } = await supabase
          .from('profiles')
          .select('*')
          .or(`user_id.eq.${userId},id.eq.${userId}`)
          .maybeSingle()

        if (prof) setProfile(prof)

        const targetUserId = prof?.user_id || userId

        try {
          const { data: assigneeRows } = await supabase
            .from('task_assignees')
            .select('task_id')
            .eq('user_id', targetUserId)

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

        try {
          const { data: pts } = await supabase
            .from('points_transactions')
            .select('*')
            .eq('user_id', targetUserId)
            .order('created_at', { ascending: false })

          if (pts) {
            setTransactions(pts)
            const sum = pts.reduce((acc, curr) => acc + curr.points, 0)
            setTotalPoints(sum)
          }
        } catch (ptsErr) {
          console.warn('Error fetching points transactions:', ptsErr)
        }

        if (members && members.length > 0) {
          const memberUserIds = members.map((m) => m.user_id)
          const { data: allPts } = await supabase
            .from('points_transactions')
            .select('user_id, points')
            .in('user_id', memberUserIds)

          const pointsMap: Record<string, number> = {}
          if (allPts) {
            allPts.forEach((p) => {
              pointsMap[p.user_id] = (pointsMap[p.user_id] || 0) + p.points
            })
          }

          const ranked: LeaderboardMember[] = members.map((m) => ({
            profile: m,
            points: pointsMap[m.user_id] || 0,
            completedTasks: 0,
            rank: 0,
          }))

          ranked.sort((a, b) => b.points - a.points)
          ranked.forEach((item, index) => {
            item.rank = index + 1
          })

          setLeaderboard(ranked)

          const myRankItem = ranked.find((r) => r.profile.user_id === targetUserId || r.profile.id === targetUserId)
          if (myRankItem) setUserRank(myRankItem.rank)
        }
      } catch (err) {
        console.error('Error loading profile data:', err)
      } finally {
        setLoading(false)
      }
    }

    loadProfileData()
  }, [userId, members, currentHousehold])

  const completedTasksCount = tasks.filter((t) => t.status === 'completed' || t.status === 'approved').length
  const pendingTasksCount = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress').length
  const completionRate = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0

  if (loading) {
    return <div className="text-center py-16 text-slate-500 font-medium">Loading user profile...</div>
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in-up">
      {/* Profile Header Studio Panel (100% Crisp Visibility in Light Mode & Dark Mode) */}
      <div className="studio-panel ambient-glow-bg p-6 sm:p-8 text-center space-y-5 relative overflow-hidden bg-white/80 dark:bg-slate-900/80 text-slate-900 dark:text-white border-slate-200/80 dark:border-slate-800/80 rounded-3xl shadow-xl">
        <div className="relative inline-block">
          <Avatar className="h-28 w-28 mx-auto ring-4 ring-teal-500/40 shadow-2xl">
            <AvatarImage src={profile?.avatar_url || ''} />
            <AvatarFallback className="bg-gradient-to-br from-teal-600 to-emerald-600 text-white font-extrabold text-3xl">
              {profile?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
            </AvatarFallback>
          </Avatar>
          {userRank === 1 && (
            <div className="absolute -top-2 -right-2 h-9 w-9 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-lg border-2 border-white dark:border-slate-900">
              <Crown className="h-5 w-5 text-amber-100" />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{profile?.full_name || 'Family Member'}</h1>
            {userRank && (
              <Badge className="bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-xs font-extrabold px-2.5 py-0.5 flex items-center gap-1 rounded-full">
                <Trophy className="h-3.5 w-3.5 text-amber-500" /> Rank #{userRank}
              </Badge>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <Badge className="teal-badge text-xs uppercase px-3 py-1 font-extrabold rounded-full">
              Role: {profile?.role || 'Member'}
            </Badge>
          </div>
        </div>

        {/* Quick Stats Banner (Clean Studio Cards in Light & Dark Mode) */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
          <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shadow-sm">
            <span className="text-[9px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider">Total Points</span>
            <span className="text-xl font-black text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1 font-mono">
              <Award className="h-5 w-5" /> {totalPoints} pts
            </span>
          </div>

          <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shadow-sm">
            <span className="text-[9px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider">Done Chores</span>
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-1 font-mono">
              <CheckSquare className="h-5 w-5" /> {completedTasksCount}
            </span>
          </div>

          <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shadow-sm">
            <span className="text-[9px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider">Pending</span>
            <span className="text-xl font-black text-teal-600 dark:text-teal-400 flex items-center gap-1 mt-1 font-mono">
              <Clock className="h-5 w-5" /> {pendingTasksCount}
            </span>
          </div>

          <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shadow-sm">
            <span className="text-[9px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider">Completion</span>
            <span className="text-xl font-black text-teal-600 dark:text-teal-400 flex items-center gap-1 mt-1 font-mono">
              <TrendingUp className="h-5 w-5" /> {completionRate}%
            </span>
          </div>
        </div>
      </div>

      {/* Tabs View: Leaderboard, Assigned Chores, Points History */}
      <Tabs defaultValue="leaderboard" className="w-full space-y-6">
        <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-2 rounded-2xl flex flex-wrap sm:flex-nowrap items-center gap-2 w-full text-xs font-bold h-auto mb-6 shadow-sm">
          <TabsTrigger value="leaderboard" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-teal-600 data-[state=active]:text-white flex-1 justify-center gap-1.5 font-extrabold">
            <Trophy className="h-4 w-4 text-amber-500" /> Household Leaderboard
          </TabsTrigger>
          <TabsTrigger value="tasks" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-teal-600 data-[state=active]:text-white flex-1 justify-center gap-1.5 font-extrabold">
            <CheckSquare className="h-4 w-4" /> Assigned Chores ({tasks.length})
          </TabsTrigger>
          <TabsTrigger value="points" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-teal-600 data-[state=active]:text-white flex-1 justify-center gap-1.5 font-extrabold">
            <History className="h-4 w-4" /> Points Ledger ({transactions.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Leaderboard */}
        <TabsContent value="leaderboard" className="space-y-3">
          {leaderboard.map((item) => {
            const isTargetUser = item.profile.user_id === (profile?.user_id || userId)
            return (
              <Card
                key={item.profile.id}
                className={`p-4 border transition-all flex items-center justify-between gap-4 rounded-2xl ${
                  isTargetUser
                    ? 'studio-panel border-teal-500 shadow-md ring-1 ring-teal-500/40 bg-teal-50/50 dark:bg-teal-950/40'
                    : 'studio-panel border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-2xl flex items-center justify-center font-black text-sm shrink-0">
                    {item.rank === 1 ? (
                      <Crown className="h-6 w-6 text-amber-500 animate-bounce" />
                    ) : item.rank === 2 ? (
                      <Medal className="h-6 w-6 text-slate-400" />
                    ) : item.rank === 3 ? (
                      <Medal className="h-6 w-6 text-amber-700" />
                    ) : (
                      <span className="text-slate-400 font-mono">#{item.rank}</span>
                    )}
                  </div>

                  <Avatar className="h-12 w-12 shrink-0 ring-2 ring-teal-500/20">
                    <AvatarImage src={item.profile.avatar_url || ''} />
                    <AvatarFallback className="bg-teal-600 text-white font-bold text-xs">
                      {item.profile.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                    </AvatarFallback>
                  </Avatar>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h4 className="font-extrabold text-base text-slate-900 dark:text-white">{item.profile.full_name}</h4>
                      {isTargetUser && (
                        <Badge className="teal-badge text-[9px] font-extrabold px-2 py-0.5">
                          You
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-teal-600 dark:text-teal-400 font-extrabold capitalize">{item.profile.role}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="teal-badge px-4 py-2 text-amber-600 dark:text-amber-400 text-sm font-black flex items-center gap-1.5 rounded-2xl">
                    <Award className="h-4 w-4" /> +{item.points} pts
                  </div>
                </div>
              </Card>
            )
          })}
        </TabsContent>

        {/* Tab 2: Assigned Chores */}
        <TabsContent value="tasks" className="space-y-3">
          {tasks.length === 0 ? (
            <div className="studio-panel p-12 text-center text-slate-500 space-y-2">
              <CheckSquare className="h-10 w-10 mx-auto text-slate-400 dark:text-slate-600" />
              <p className="text-sm font-medium">No tasks assigned to {profile?.full_name || 'user'} yet.</p>
            </div>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="studio-panel p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge className="text-[10px] capitalize bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                      {task.priority} Priority
                    </Badge>
                  </div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{task.title}</h3>
                  {task.due_date && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                      <Clock className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" /> Due {new Date(task.due_date).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="teal-badge px-3 py-1 text-amber-600 dark:text-amber-400 text-xs font-black flex items-center gap-1">
                    <Award className="h-3.5 w-3.5" /> +{task.points} pts
                  </div>
                  <Badge className="teal-badge text-xs capitalize font-bold">
                    {task.status}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </TabsContent>

        {/* Tab 3: Points History */}
        <TabsContent value="points" className="space-y-3">
          {transactions.length === 0 ? (
            <div className="studio-panel p-12 text-center text-slate-500 space-y-2">
              <History className="h-10 w-10 mx-auto text-slate-400 dark:text-slate-600" />
              <p className="text-sm font-medium">No points transactions recorded yet.</p>
            </div>
          ) : (
            transactions.map((tx) => (
              <div key={tx.id} className="studio-panel p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">{tx.reason || 'Points awarded'}</h4>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {new Date(tx.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
                <span className="font-black text-amber-600 dark:text-amber-400 text-base font-mono">+ {tx.points} pts</span>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
