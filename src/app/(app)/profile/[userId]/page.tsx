'use client'

import { useEffect, useState, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Profile, Task, PointsTransaction } from '@/types/database'
import { PageTransition } from '@/components/design/motion'
import { ProfileView } from '@/components/profile/ProfileView'
import { getRewardPeriodStart } from '@/lib/rewards/rewardPeriod'

interface LeaderboardMember {
  profile: Profile
  points: number
  rank: number
}

export default function UserProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params)
  const supabase = createClient()
  const { currentHousehold, members, userProfile } = useHouseholdStore()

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
          const { data: assigneeRows } = await supabase.from('task_assignees').select('task_id').eq('user_id', targetUserId)
          if (assigneeRows && assigneeRows.length > 0) {
            const { data: taskData } = await supabase.from('tasks').select('*').in('id', assigneeRows.map((a: { task_id: string }) => a.task_id))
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
            setTotalPoints(pts.reduce((acc: number, curr: PointsTransaction) => acc + curr.points, 0))
          }
        } catch (ptsErr) {
          console.warn('Error fetching points transactions:', ptsErr)
        }

        if (members && members.length > 0) {
          const memberUserIds = members.map((m) => m.user_id)
          const periodStart = getRewardPeriodStart(currentHousehold)
          const { data: allPts } = await supabase.from('points_transactions').select('user_id, points, created_at').in('user_id', memberUserIds)
          const periodMs = periodStart.getTime()
          const pointsMap: Record<string, number> = {}
          allPts?.forEach((p: { user_id: string; points: number; created_at?: string }) => {
            if (p.created_at && new Date(p.created_at).getTime() < periodMs) return
            pointsMap[p.user_id] = (pointsMap[p.user_id] || 0) + p.points
          })
          const ranked: LeaderboardMember[] = members.map((m) => ({
            profile: m,
            points: pointsMap[m.user_id] || 0,
            rank: 0,
          }))
          ranked.sort((a, b) => b.points - a.points)
          ranked.forEach((item, index) => { item.rank = index + 1 })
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
    return <div className="text-center py-16 text-muted-foreground text-sm">Loading profile...</div>
  }

  return (
    <PageTransition>
      <ProfileView
        profile={profile}
        userRank={userRank}
        totalPoints={totalPoints}
        completedTasksCount={completedTasksCount}
        pendingTasksCount={pendingTasksCount}
        completionRate={completionRate}
        tasks={tasks}
        transactions={transactions}
        leaderboard={leaderboard}
        targetUserId={profile?.user_id || userId}
        currentUserId={userProfile?.user_id}
      />
    </PageTransition>
  )
}
