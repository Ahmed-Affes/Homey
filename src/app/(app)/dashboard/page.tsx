'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  CheckSquare,
  Calendar as CalendarIcon,
  MessageSquare,
  ListTodo,
  Plus,
  Users,
  Copy,
  Sparkles,
  Clock,
  CheckCircle2,
  Home,
  Award,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Activity,
  Loader2,
  ChevronRight,
} from 'lucide-react'
import { Task, Event, List } from '@/types/database'

interface ActivityItem {
  id: string
  title: string
  time: string
  type: 'task' | 'event' | 'point'
  actorName: string
}

export default function DashboardPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, setCurrentHousehold, members, setUserProfile } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [lists, setLists] = useState<List[]>([])
  const [loading, setLoading] = useState(true)
  const [userPoints, setUserPoints] = useState<number | null>(null)
  const [tasksDueTodayCount, setTasksDueTodayCount] = useState<number | null>(null)
  const [upcomingEventsCount, setUpcomingEventsCount] = useState<number | null>(null)
  const [recentActivities, setRecentActivities] = useState<ActivityItem[]>([])

  // Create / Join household state
  const [newHouseholdName, setNewHouseholdName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isJoinOpen, setIsJoinOpen] = useState(false)

  // Dynamic greeting based on current time
  const currentHour = new Date().getHours()
  const greetingTime = currentHour < 12 ? 'Good Morning' : currentHour < 18 ? 'Good Afternoon' : 'Good Evening'

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

    async function loadDashboardData() {
      try {
        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)
        const todayEnd = new Date()
        todayEnd.setHours(23, 59, 59, 999)

        const [
          { data: taskData },
          { data: eventData },
          { data: listData },
          { count: dueTodayCount },
          { count: futureEvtCount },
        ] = await Promise.all([
          supabase
            .from('tasks')
            .select('*')
            .eq('household_id', currentHousehold!.id)
            .order('created_at', { ascending: false })
            .limit(10),

          supabase
            .from('events')
            .select('*')
            .eq('household_id', currentHousehold!.id)
            .gte('start_time', new Date().toISOString())
            .order('start_time', { ascending: true })
            .limit(10),

          supabase
            .from('lists')
            .select('*')
            .eq('household_id', currentHousehold!.id)
            .limit(10),

          supabase
            .from('tasks')
            .select('*', { count: 'exact', head: true })
            .eq('household_id', currentHousehold!.id)
            .gte('due_date', todayStart.toISOString())
            .lte('due_date', todayEnd.toISOString()),

          supabase
            .from('events')
            .select('*', { count: 'exact', head: true })
            .eq('household_id', currentHousehold!.id)
            .gte('start_time', new Date().toISOString()),
        ])

        if (taskData) setTasks(taskData)
        if (eventData) setEvents(eventData)
        if (listData) setLists(listData)
        setTasksDueTodayCount(dueTodayCount !== null ? dueTodayCount : 0)
        setUpcomingEventsCount(futureEvtCount !== null ? futureEvtCount : 0)

        // Query user's real total points
        if (userProfile) {
          const { data: pts } = await supabase
            .from('points_transactions')
            .select('points')
            .eq('user_id', userProfile.user_id)

          if (pts) {
            setUserPoints(pts.reduce((acc, curr) => acc + curr.points, 0))
          } else {
            setUserPoints(0)
          }
        }

        // Build recent activities feed from real DB queries
        const activities: ActivityItem[] = []

        if (taskData) {
          taskData.forEach((t) => {
            activities.push({
              id: `t_${t.id}`,
              title: `Task "${t.title}" (${t.status.replace('_', ' ')})`,
              time: t.created_at,
              type: 'task',
              actorName: 'Household Member',
            })
          })
        }

        if (eventData) {
          eventData.forEach((e) => {
            activities.push({
              id: `e_${e.id}`,
              title: `Event "${e.title}" scheduled`,
              time: e.created_at,
              type: 'event',
              actorName: 'Household Admin',
            })
          })
        }

        activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
        setRecentActivities(activities.slice(0, 10))

      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadDashboardData()
  }, [currentHousehold, userProfile])

  const handleCreateHousehold = async () => {
    if (!newHouseholdName.trim()) return
    try {
      const { data: { user }, error: userErr } = await supabase.auth.getUser()
      if (userErr || !user) {
        toast.error('You must be signed in to create a household')
        return
      }

      let profile = userProfile
      if (!profile) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
        if (prof) {
          profile = prof
          setUserProfile(prof)
        } else {
          const { data: newProf } = await supabase
            .from('profiles')
            .upsert({
              user_id: user.id,
              full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Owner',
              role: 'owner',
            }, { onConflict: 'user_id' })
            .select()
            .single()
          if (newProf) {
            profile = newProf
            setUserProfile(newProf)
          }
        }
      }

      const householdId = crypto.randomUUID()
      const inviteCode = Math.random().toString(36).substring(2, 10)

      const { error: houseErr } = await supabase
        .from('households')
        .insert({
          id: householdId,
          name: newHouseholdName.trim(),
          invite_code: inviteCode,
          owner_id: profile?.id || null,
        })

      if (houseErr) {
        toast.error(`Household creation error: ${houseErr.message}`)
        return
      }

      await supabase.from('household_members').insert({
        household_id: householdId,
        user_id: user.id,
        role: 'owner',
      })

      await supabase
        .from('profiles')
        .update({ household_id: householdId, role: 'owner' })
        .eq('user_id', user.id)

      const { data: house } = await supabase
        .from('households')
        .select('*')
        .eq('id', householdId)
        .single()

      const finalHousehold = house || {
        id: householdId,
        name: newHouseholdName.trim(),
        invite_code: inviteCode,
        owner_id: profile?.id || null,
        created_at: new Date().toISOString(),
      }

      setCurrentHousehold(finalHousehold)
      toast.success(`Created "${finalHousehold.name}"!`)
      setIsCreateOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create household')
    }
  }

  const handleJoinHousehold = async () => {
    if (!joinCode.trim()) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        toast.error('You must be signed in to join a household')
        return
      }

      const cleanCode = joinCode.trim()

      const { data: house, error: findErr } = await supabase
        .from('households')
        .select('*')
        .ilike('invite_code', cleanCode)
        .maybeSingle()

      if (findErr || !house) {
        toast.error('Invalid invite code. Please check your 8-character code.')
        return
      }

      // Prevent joining own household or sending invite to oneself
      if (house.id === currentHousehold?.id || house.owner_id === user.id) {
        toast.error('You cannot accept an invitation to your own household!')
        return
      }

      const { data: existingMember } = await supabase
        .from('household_members')
        .select('id')
        .eq('household_id', house.id)
        .eq('user_id', user.id)
        .maybeSingle()

      if (existingMember) {
        toast.error('You are already a member of this household!')
        return
      }

      await supabase.from('household_members').upsert({
        household_id: house.id,
        user_id: user.id,
        role: 'member',
      }, { onConflict: 'household_id,user_id' })

      const { data: updatedProfile } = await supabase
        .from('profiles')
        .update({ household_id: house.id, role: 'member' })
        .eq('user_id', user.id)
        .select()
        .single()

      if (updatedProfile) {
        setUserProfile(updatedProfile)
      }

      const { data: householdMembers } = await supabase
        .from('profiles')
        .select('*')
        .eq('household_id', house.id)

      if (householdMembers) {
        useHouseholdStore.getState().setMembers(householdMembers)
      }

      setCurrentHousehold(house)
      toast.success(`Successfully joined "${house.name}"!`)
      setIsJoinOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to join household')
    }
  }

  const handleCopyInviteCode = async () => {
    if (currentHousehold?.invite_code) {
      const ok = await copyToClipboard(currentHousehold.invite_code)
      if (ok) toast.success('Invite code copied to clipboard!')
      else toast.info(`Invite Code: ${currentHousehold.invite_code}`)
    }
  }

  const completedTasksCount = tasks.filter((t) => t.status === 'completed' || t.status === 'approved').length
  const totalTasksCount = tasks.length
  const completionPercent = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0

  // Filtered Max 4 rows
  const displayedTasks = tasks.slice(0, 4)
  const displayedActivities = recentActivities.slice(0, 4)
  const displayedMembers = members.slice(0, 4)
  const displayedLists = lists.slice(0, 4)

  if (!currentHousehold && !loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 text-center space-y-8 animate-fade-in-up">
        <div className="mx-auto h-20 w-20 rounded-3xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-xl shadow-teal-500/30">
          <Home className="h-10 w-10 text-white" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Welcome to Homey, {userProfile?.full_name || 'Friend'}!</h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm max-w-md mx-auto font-medium">
            To get started, create a new household for your family or enter an invite code from an existing household.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="studio-panel p-6 flex flex-col items-center justify-between text-center space-y-4">
            <div className="space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
                <Plus className="h-6 w-6" />
              </div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">Create Household</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Start a new family hub as the household owner.</p>
            </div>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger className="w-full">
                <div className="teal-btn-primary px-6 py-3 text-white font-extrabold text-sm cursor-pointer rounded-2xl w-full mt-4 shadow-lg">
                  Create New
                </div>
              </DialogTrigger>
              <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-3xl p-6 shadow-2xl">
                <DialogHeader>
                  <DialogTitle className="text-xl font-black">Create Household</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <Input
                    placeholder="Household Name (e.g. The Morgan Family)"
                    value={newHouseholdName}
                    onChange={(e) => setNewHouseholdName(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11"
                  />
                  <Button onClick={handleCreateHousehold} className="teal-btn-primary w-full h-12 font-extrabold rounded-2xl shadow-lg">
                    Create Household
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="studio-panel p-6 flex flex-col items-center justify-between text-center space-y-4">
            <div className="space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">Join Household</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Enter your family&apos;s 8-character invite code.</p>
            </div>
            <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
              <DialogTrigger className="w-full">
                <div className="border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-6 py-3 font-extrabold text-sm cursor-pointer rounded-2xl w-full mt-4 shadow-sm">
                  Enter Code
                </div>
              </DialogTrigger>
              <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-3xl p-6 shadow-2xl">
                <DialogHeader>
                  <DialogTitle className="text-xl font-black">Join Household</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <Input
                    placeholder="8-character invite code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono rounded-xl h-11"
                  />
                  <Button onClick={handleJoinHousehold} className="teal-btn-primary w-full h-12 font-extrabold rounded-2xl shadow-lg">
                    Join Household
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Studio Header Panel (Vibrant in Light Mode & Dark Mode with pure Teal accents) */}
      <div className="studio-panel ambient-glow-bg p-6 md:p-8 border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-white shadow-xl rounded-3xl relative overflow-hidden bg-white/80 dark:bg-slate-900/80">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-16 w-16 md:h-20 md:w-20 ring-4 ring-teal-500/30 shadow-xl">
                <AvatarImage src={userProfile?.avatar_url || ''} />
                <AvatarFallback className="bg-gradient-to-br from-teal-600 to-emerald-600 text-white font-black text-2xl">
                  {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'HM'}
                </AvatarFallback>
              </Avatar>
              <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" title="Online" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="teal-badge text-[10px] uppercase font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-teal-600 dark:text-teal-400" /> {greetingTime}
                </Badge>
                <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-[10px] uppercase font-black px-2.5 py-0.5 rounded-full">
                  {userProfile?.role || 'Member'}
                </Badge>
              </div>

              <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {userProfile?.full_name || 'Family Member'}
              </h1>
              <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 font-medium">
                {currentHousehold?.name} • Code: <span className="font-mono text-teal-600 dark:text-teal-400 font-bold">{currentHousehold?.invite_code}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <Button onClick={handleCopyInviteCode} variant="outline" className="border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white font-bold rounded-2xl text-xs gap-2 shadow-sm">
              <Copy className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Copy Code
            </Button>
            <Link href="/tasks" className="w-full md:w-auto">
              <Button className="teal-btn-primary w-full md:w-auto px-5 py-2.5 font-black text-xs rounded-2xl gap-2 flex items-center justify-center shadow-md">
                Add Chore <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-transparent border border-teal-500/30 text-slate-900 dark:text-white shadow-md space-y-1">
          <span className="text-[11px] font-black text-teal-600 dark:text-teal-400 uppercase tracking-wider block">THIS MONTH</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">
            {userPoints !== null ? `${userPoints} pts` : '0 pts'}
          </div>
          <span className="text-[10px] text-teal-700 dark:text-teal-300 font-medium block">Personal points balance</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">TASKS DUE TODAY</span>
          {tasksDueTodayCount === null ? (
            <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
          ) : (
            <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{tasksDueTodayCount}</div>
          )}
          <span className="text-[10px] text-slate-400 font-medium block">Awaiting completion</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">FAMILY ROSTER</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{members.length}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Active members</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">UPCOMING EVENTS</span>
          {upcomingEventsCount === null ? (
            <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
          ) : (
            <div className="text-3xl font-black text-teal-600 dark:text-teal-400 font-mono">{upcomingEventsCount}</div>
          )}
          <span className="text-[10px] text-slate-400 font-medium block">Scheduled on calendar</span>
        </div>
      </div>

      {/* Main Content Grid (Max 4 rows per section + View All link) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Tasks Feed (Max 4 Rows) */}
          <div className="studio-panel p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <CheckSquare className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">Active Tasks & Chores</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Manage duties & claim rewards (Max 4 shown)</p>
                </div>
              </div>
              <Link href="/tasks">
                <Button variant="ghost" size="sm" className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 font-extrabold flex items-center gap-1">
                  View All ({tasks.length}) <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {displayedTasks.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-3">
                <CheckCircle2 className="h-10 w-10 mx-auto text-slate-400 dark:text-slate-600" />
                <p className="text-sm font-medium">No tasks created yet for this household.</p>
                <Link href="/tasks">
                  <Button size="sm" className="teal-btn-primary text-white text-xs font-extrabold">
                    Create Task
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-teal-500/50 transition-all duration-200 group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="h-3 w-3 rounded-full bg-teal-500 shrink-0 group-hover:scale-125 transition-transform" />
                      <div className="flex flex-col">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">{task.title}</span>
                        {task.due_date && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                            <Clock className="h-3 w-3 text-teal-500" /> Due {new Date(task.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge className="bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-800 text-[10px] font-black px-2.5 py-0.5">
                        +{task.points} pts
                      </Badge>
                      <Badge className="teal-badge text-[10px] capitalize font-black">
                        {task.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Household Activity Feed (Max 4 Rows) */}
          <div className="studio-panel p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <Activity className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Recent Household Activity</h3>
              </div>
              <span className="text-xs text-slate-400 font-mono font-medium">Max 4 shown</span>
            </div>

            {displayedActivities.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4 font-medium">No recent household activities logged.</p>
            ) : (
              <div className="space-y-3">
                {displayedActivities.map((act) => (
                  <div key={act.id} className="flex items-center justify-between text-xs p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/80">
                    <div className="flex items-center gap-2.5">
                      <div className="h-2 w-2 rounded-full bg-teal-500 shrink-0" />
                      <span className="font-bold text-slate-800 dark:text-slate-200">{act.title}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">{new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar (1 Col) */}
        <div className="space-y-6">
          {/* Chore Completion Widget */}
          <div className="studio-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">CHORE COMPLETION</h4>
              <span className="text-sm font-black text-teal-600 dark:text-teal-400 font-mono">{completionPercent}%</span>
            </div>

            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-teal-500 to-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${completionPercent}%` }}
              />
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-slate-600 dark:text-slate-400">Total Chores</span>
                <span className="font-bold text-slate-900 dark:text-white font-mono">{totalTasksCount}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-slate-600 dark:text-slate-400">Completed & Approved</span>
                <span className="font-bold text-emerald-500 font-mono">{completedTasksCount}</span>
              </div>
            </div>
          </div>

          {/* Members (Max 4 Rows) */}
          <div className="studio-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Family ({members.length})
              </h3>
              <Link href="/family">
                <Button variant="ghost" size="sm" className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 font-extrabold">
                  View All ({members.length})
                </Button>
              </Link>
            </div>
            <div className="space-y-3">
              {displayedMembers.map((m) => (
                <Link key={m.id} href={`/profile/${m.user_id}`}>
                  <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-teal-500/40 transition-all cursor-pointer group">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={m.avatar_url || ''} />
                        <AvatarFallback className="bg-teal-600 text-white font-bold text-xs">
                          {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-teal-600 dark:group-hover:text-teal-300">{m.full_name}</span>
                        <span className="text-[10px] text-teal-600 dark:text-teal-400 font-extrabold capitalize">{m.role}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Quick Lists (Max 4 Rows) */}
          <div className="studio-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Lists ({lists.length})
              </h3>
              <Link href="/lists">
                <Button variant="ghost" size="sm" className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 font-extrabold">
                  View All ({lists.length})
                </Button>
              </Link>
            </div>
            {displayedLists.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4 font-medium">No lists created yet.</p>
            ) : (
              <div className="space-y-2">
                {displayedLists.map((l) => (
                  <Link key={l.id} href={`/lists/${l.id}`}>
                    <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-teal-500/50 transition-all flex items-center justify-between text-xs text-slate-900 dark:text-slate-200">
                      <span className="font-extrabold">{l.title}</span>
                      <Badge variant="outline" className="text-[10px] capitalize border-slate-300 dark:border-slate-700 font-bold">
                        {l.type}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
