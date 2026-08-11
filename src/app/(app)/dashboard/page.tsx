'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  CheckSquare,
  Plus,
  Users,
  Copy,
  Sparkles,
  Clock,
  Home,
  ArrowRight,
  Activity,
  ChevronRight,
  ListTodo,
  Trophy,
  CalendarDays,
  Zap,
} from 'lucide-react'
import { Task, Event, List } from '@/types/database'
import { PageTransition, StaggerContainer, StaggerItem } from '@/components/design/motion'
import { EmptyState } from '@/components/design/EmptyState'
import { StatCard, SectionCard } from '@/components/design/cards'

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

  const [newHouseholdName, setNewHouseholdName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isJoinOpen, setIsJoinOpen] = useState(false)

  const currentHour = new Date().getHours()
  const greetingTime = currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening'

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
          supabase.from('tasks').select('*').eq('household_id', currentHousehold!.id).order('created_at', { ascending: false }).limit(10),
          supabase.from('events').select('*').eq('household_id', currentHousehold!.id).gte('start_time', new Date().toISOString()).order('start_time', { ascending: true }).limit(10),
          supabase.from('lists').select('*').eq('household_id', currentHousehold!.id).limit(10),
          supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('household_id', currentHousehold!.id).gte('due_date', todayStart.toISOString()).lte('due_date', todayEnd.toISOString()),
          supabase.from('events').select('*', { count: 'exact', head: true }).eq('household_id', currentHousehold!.id).gte('start_time', new Date().toISOString()),
        ])

        if (taskData) setTasks(taskData)
        if (eventData) setEvents(eventData)
        if (listData) setLists(listData)
        setTasksDueTodayCount(dueTodayCount ?? 0)
        setUpcomingEventsCount(futureEvtCount ?? 0)

        if (userProfile) {
          const { data: pts } = await supabase.from('points_transactions').select('points').eq('user_id', userProfile.user_id)
          setUserPoints(pts ? pts.reduce((acc, curr) => acc + curr.points, 0) : 0)
        }

        const activities: ActivityItem[] = []
        taskData?.forEach((t) => activities.push({ id: `t_${t.id}`, title: `Task "${t.title}" (${t.status.replace('_', ' ')})`, time: t.created_at, type: 'task', actorName: 'Household Member' }))
        eventData?.forEach((e) => activities.push({ id: `e_${e.id}`, title: `Event "${e.title}" scheduled`, time: e.created_at, type: 'event', actorName: 'Household Admin' }))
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
      if (userErr || !user) { toast.error('You must be signed in'); return }

      let profile = userProfile
      if (!profile) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
        if (prof) { profile = prof; setUserProfile(prof) }
        else {
          const { data: newProf } = await supabase.from('profiles').upsert({ user_id: user.id, full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Owner', role: 'owner' }, { onConflict: 'user_id' }).select().single()
          if (newProf) { profile = newProf; setUserProfile(newProf) }
        }
      }

      const householdId = crypto.randomUUID()
      const inviteCode = Math.random().toString(36).substring(2, 10)

      const { error: houseErr } = await supabase.from('households').insert({ id: householdId, name: newHouseholdName.trim(), invite_code: inviteCode, owner_id: profile?.id || null })
      if (houseErr) { toast.error(houseErr.message); return }

      await supabase.from('household_members').insert({ household_id: householdId, user_id: user.id, role: 'owner' })
      await supabase.from('profiles').update({ household_id: householdId, role: 'owner' }).eq('user_id', user.id)

      const { data: house } = await supabase.from('households').select('*').eq('id', householdId).single()
      setCurrentHousehold(house || { id: householdId, name: newHouseholdName.trim(), invite_code: inviteCode, owner_id: profile?.id || null, created_at: new Date().toISOString() })
      toast.success(`Created "${newHouseholdName.trim()}"!`)
      setIsCreateOpen(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create household')
    }
  }

  const handleJoinHousehold = async () => {
    if (!joinCode.trim()) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { toast.error('You must be signed in'); return }

      const res = await fetch(`/api/invite/${encodeURIComponent(joinCode.trim())}`, { method: 'POST' })
      const json = await res.json()
      if (!res.ok || json.error) { toast.error(json.error || 'Invalid invite code'); return }

      if (json.updatedProfile) setUserProfile(json.updatedProfile)
      if (json.members) useHouseholdStore.getState().setMembers(json.members)
      if (json.household) setCurrentHousehold(json.household)

      toast.success(`Joined "${json.household?.name || 'household'}"!`)
      setIsJoinOpen(false)
      setJoinCode('')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to join')
    }
  }

  const handleCopyInviteCode = async () => {
    if (currentHousehold?.invite_code) {
      const ok = await copyToClipboard(currentHousehold.invite_code)
      if (ok) toast.success('Invite code copied!')
      else toast.info(`Code: ${currentHousehold.invite_code}`)
    }
  }

  const completedTasksCount = tasks.filter((t) => t.status === 'completed' || t.status === 'approved').length
  const totalTasksCount = tasks.length
  const completionPercent = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0

  const displayedTasks = tasks.slice(0, 4)
  const displayedActivities = recentActivities.slice(0, 4)
  const displayedMembers = members.slice(0, 4)
  const displayedLists = lists.slice(0, 4)

  if (!currentHousehold && !loading) {
    return (
      <PageTransition>
        <div className="max-w-2xl mx-auto py-12 sm:py-20 px-4 text-center">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-xl shadow-indigo-500/25 mb-6">
            <Home className="h-8 w-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Welcome, {userProfile?.full_name?.split(' ')[0] || 'there'}
          </h1>
          <p className="text-muted-foreground text-sm mt-2 max-w-md mx-auto">
            Create a household for your family or join one with an invite code to get started.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-10">
            <div className="studio-panel p-6 text-left space-y-4">
              <div className="h-11 w-11 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                <Plus className="h-5 w-5 text-indigo-500" />
              </div>
              <div>
                <h3 className="font-semibold">Create household</h3>
                <p className="text-xs text-muted-foreground mt-1">Start fresh as the owner and invite your family.</p>
              </div>
              <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogTrigger className="w-full">
                  <div className="teal-btn-primary w-full py-2.5 text-sm font-semibold rounded-lg cursor-pointer">Create new</div>
                </DialogTrigger>
                <DialogContent className="rounded-xl">
                  <DialogHeader><DialogTitle>Create household</DialogTitle></DialogHeader>
                  <div className="space-y-4 pt-2">
                    <Input placeholder="e.g. The Morgan Family" value={newHouseholdName} onChange={(e) => setNewHouseholdName(e.target.value)} />
                    <Button onClick={handleCreateHousehold} className="teal-btn-primary w-full h-10">Create</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="studio-panel p-6 text-left space-y-4">
              <div className="h-11 w-11 rounded-xl bg-violet-500/10 flex items-center justify-center">
                <Users className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <h3 className="font-semibold">Join household</h3>
                <p className="text-xs text-muted-foreground mt-1">Enter your family&apos;s 8-character invite code.</p>
              </div>
              <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
                <DialogTrigger className="w-full">
                  <div className="w-full py-2.5 text-sm font-semibold rounded-lg border border-border bg-secondary/50 hover:bg-secondary transition-colors cursor-pointer">Enter code</div>
                </DialogTrigger>
                <DialogContent className="rounded-xl">
                  <DialogHeader><DialogTitle>Join household</DialogTitle></DialogHeader>
                  <div className="space-y-4 pt-2">
                    <Input placeholder="Invite code" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} className="font-mono" />
                    <Button onClick={handleJoinHousehold} className="teal-btn-primary w-full h-10">Join</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
      <StaggerContainer className="space-y-6 sm:space-y-8">
        {/* Hero welcome card */}
        <StaggerItem>
          <div className="studio-panel ambient-glow-bg p-5 sm:p-7 relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
              <div className="flex items-center gap-4">
                <Avatar className="h-14 w-14 sm:h-16 sm:w-16 ring-2 ring-indigo-500/20">
                  <AvatarImage src={userProfile?.avatar_url || ''} />
                  <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-lg font-medium">
                    {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'HM'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <Badge className="teal-badge text-[10px] gap-1"><Sparkles className="h-3 w-3" /> {greetingTime}</Badge>
                    <Badge variant="secondary" className="text-[10px] capitalize">{userProfile?.role || 'Member'}</Badge>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{userProfile?.full_name || 'Family Member'}</h1>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                    {currentHousehold?.name} · Code <span className="font-mono text-indigo-500 dark:text-indigo-400">{currentHousehold?.invite_code}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={handleCopyInviteCode} variant="outline" size="sm" className="rounded-lg gap-1.5 text-xs">
                  <Copy className="h-3.5 w-3.5" /> Copy code
                </Button>
                <Link href="/tasks">
                  <Button className="teal-btn-primary h-9 px-4 text-xs rounded-lg gap-1.5">
                    Add chore <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </StaggerItem>

        {/* Stats */}
        <StaggerItem>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard label="Points" value={userPoints !== null ? `${userPoints} pts` : '—'} hint="Your balance this month" icon={Trophy} accent loading={userPoints === null && loading} />
            <StatCard label="Due today" value={tasksDueTodayCount ?? '—'} hint="Tasks awaiting you" icon={Zap} loading={tasksDueTodayCount === null && loading} />
            <StatCard label="Family" value={members.length} hint="Active members" icon={Users} />
            <StatCard label="Events" value={upcomingEventsCount ?? '—'} hint="Upcoming on calendar" icon={CalendarDays} accent loading={upcomingEventsCount === null && loading} />
          </div>
        </StaggerItem>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <StaggerItem>
              <SectionCard
                title="Active tasks"
                description="Chores and duties for your household"
                icon={CheckSquare}
                action={
                  <Link href="/tasks">
                    <Button variant="ghost" size="sm" className="text-xs text-indigo-500 gap-1 h-8">
                      View all ({tasks.length}) <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                }
              >
                {displayedTasks.length === 0 ? (
                  <EmptyState
                    variant="compact"
                    icon={CheckSquare}
                    title="No tasks yet"
                    description="Create your first chore and assign it to a family member."
                    actionLabel="Create task"
                    actionHref="/tasks"
                  />
                ) : (
                  <div className="space-y-2">
                    {displayedTasks.map((task) => (
                      <div key={task.id} className="interactive-row flex items-center justify-between p-3.5 group">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-2 w-2 rounded-full bg-indigo-500 shrink-0 group-hover:scale-125 transition-transform" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{task.title}</p>
                            {task.due_date && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                <Clock className="h-3 w-3" /> Due {new Date(task.due_date).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          <Badge variant="secondary" className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">+{task.points}</Badge>
                          <Badge className="teal-badge text-[10px] capitalize">{task.status.replace('_', ' ')}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </StaggerItem>

            <StaggerItem>
              <SectionCard title="Recent activity" description="Latest updates from your household" icon={Activity}>
                {displayedActivities.length === 0 ? (
                  <EmptyState variant="compact" icon={Activity} title="All quiet" description="Activity will appear here as your family uses Homey." />
                ) : (
                  <div className="space-y-2">
                    {displayedActivities.map((act) => (
                      <div key={act.id} className="interactive-row flex items-center justify-between p-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
                          <span className="font-medium truncate">{act.title}</span>
                        </div>
                        <span className="text-muted-foreground font-mono shrink-0 ml-2">
                          {new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </StaggerItem>
          </div>

          {/* Sidebar widgets */}
          <div className="space-y-6">
            <StaggerItem>
              <div className="studio-panel p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="section-label">Chore completion</p>
                  <span className="text-sm font-semibold font-mono text-indigo-500">{completionPercent}%</span>
                </div>
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-700" style={{ width: `${completionPercent}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-lg bg-secondary/60 text-center">
                    <p className="text-lg font-semibold font-mono">{totalTasksCount}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Total</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-500/10 text-center">
                    <p className="text-lg font-semibold font-mono text-emerald-600 dark:text-emerald-400">{completedTasksCount}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Done</p>
                  </div>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem>
              <SectionCard
                title={`Family (${members.length})`}
                icon={Users}
                action={
                  <Link href="/family"><Button variant="ghost" size="sm" className="text-xs text-indigo-500 h-8">View all</Button></Link>
                }
              >
                {displayedMembers.length === 0 ? (
                  <EmptyState variant="compact" icon={Users} title="Just you for now" description="Invite family members to join." actionLabel="Invite" actionHref="/family" />
                ) : (
                  <div className="space-y-2">
                    {displayedMembers.map((m) => (
                      <Link key={m.id} href={`/profile/${m.user_id}`}>
                        <div className="interactive-row flex items-center gap-3 p-2.5 group">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={m.avatar_url || ''} />
                            <AvatarFallback className="bg-indigo-600 text-white text-[10px]">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-xs font-medium group-hover:text-indigo-500 transition-colors">{m.full_name}</p>
                            <p className="text-[10px] text-muted-foreground capitalize">{m.role}</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </SectionCard>
            </StaggerItem>

            <StaggerItem>
              <SectionCard
                title={`Lists (${lists.length})`}
                icon={ListTodo}
                action={
                  <Link href="/lists"><Button variant="ghost" size="sm" className="text-xs text-indigo-500 h-8">View all</Button></Link>
                }
              >
                {displayedLists.length === 0 ? (
                  <EmptyState variant="compact" icon={ListTodo} title="No lists yet" description="Create a grocery or todo list." actionLabel="Create list" actionHref="/lists" />
                ) : (
                  <div className="space-y-2">
                    {displayedLists.map((l) => (
                      <Link key={l.id} href={`/lists/${l.id}`}>
                        <div className="interactive-row flex items-center justify-between p-3 text-xs">
                          <span className="font-medium">{l.title}</span>
                          <Badge variant="outline" className="text-[10px] capitalize">{l.type}</Badge>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </SectionCard>
            </StaggerItem>
          </div>
        </div>
      </StaggerContainer>
    </PageTransition>
  )
}
