'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Plus, Users, Copy, Home, ArrowRight } from 'lucide-react'
import { Task, Event, List } from '@/types/database'
import { PageTransition } from '@/components/design/motion'
import { DashboardBento } from '@/components/dashboard/DashboardBento'
import { useTranslation } from '@/components/providers/I18nProvider'
import { getRewardPeriodStart } from '@/lib/rewards/rewardPeriod'
import { canPublishTask } from '@/lib/contentPermissions'

function taskStatusLabel(status: string, t: (key: string) => string): string {
  const map: Record<string, string> = {
    pending: t('tasks.statusTodo'),
    in_progress: t('tasks.statusInProgress'),
    completed: t('tasks.statusReview'),
    approved: t('tasks.statusDone'),
  }
  return map[status] ?? status.replace('_', ' ')
}

interface ActivityItem {
  id: string
  title: string
  time: string
  type: 'task' | 'event' | 'list' | 'list_item'
  href: string
}

export default function DashboardPage() {
  const supabase = createClient()
  const { t } = useTranslation()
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
  const greetingTime = currentHour < 12 ? t('dashboard.goodMorning') : currentHour < 18 ? t('dashboard.goodAfternoon') : t('dashboard.goodEvening')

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
          { data: recentEventData },
          { data: listData },
          { data: listItemData },
          { count: dueTodayCount },
          { count: futureEvtCount },
        ] = await Promise.all([
          supabase.from('tasks').select('*').eq('household_id', currentHousehold!.id).order('created_at', { ascending: false }).limit(15),
          supabase.from('events').select('*').eq('household_id', currentHousehold!.id).gte('start_time', new Date().toISOString()).order('start_time', { ascending: true }).limit(10),
          supabase.from('events').select('*').eq('household_id', currentHousehold!.id).order('created_at', { ascending: false }).limit(10),
          supabase.from('lists').select('*').eq('household_id', currentHousehold!.id).order('created_at', { ascending: false }).limit(10),
          supabase
            .from('list_items')
            .select('id, title, created_at, list_id, lists!inner(title, household_id)')
            .eq('lists.household_id', currentHousehold!.id)
            .order('created_at', { ascending: false })
            .limit(12),
          supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('household_id', currentHousehold!.id).gte('due_date', todayStart.toISOString()).lte('due_date', todayEnd.toISOString()),
          supabase.from('events').select('*', { count: 'exact', head: true }).eq('household_id', currentHousehold!.id).gte('start_time', new Date().toISOString()),
        ])

        if (taskData) setTasks(taskData)
        if (eventData) setEvents(eventData)
        if (listData) setLists(listData)
        setTasksDueTodayCount(dueTodayCount ?? 0)
        setUpcomingEventsCount(futureEvtCount ?? 0)

        if (userProfile) {
          const periodStart = getRewardPeriodStart(currentHousehold)
          const { data: pts } = await supabase
            .from('points_transactions')
            .select('points, created_at')
            .eq('user_id', userProfile.user_id)
          const periodMs = periodStart.getTime()
          setUserPoints(
            pts
              ? pts.reduce((acc: number, curr: { points: number; created_at?: string }) => {
                  if (curr.created_at && new Date(curr.created_at).getTime() < periodMs) return acc
                  return acc + curr.points
                }, 0)
              : 0
          )
        }

        const activities: ActivityItem[] = []
        taskData?.forEach((task: Task) => activities.push({
          id: `t_${task.id}`,
          title: t('dashboard.taskActivity', { title: task.title, status: taskStatusLabel(task.status, t) }),
          time: task.created_at,
          type: 'task',
          href: '/tasks',
        }))
        recentEventData?.forEach((e: Event) => activities.push({
          id: `e_${e.id}`,
          title: t('dashboard.eventActivity', { title: e.title }),
          time: e.created_at,
          type: 'event',
          href: '/calendar',
        }))
        listData?.forEach((l: List) => activities.push({
          id: `l_${l.id}`,
          title: t('dashboard.listActivity', { title: l.title }),
          time: l.created_at,
          type: 'list',
          href: `/lists/${l.id}`,
        }))
        listItemData?.forEach((item: { id: string; title: string; created_at: string; list_id: string; lists: { title: string } | { title: string }[] }) => {
          const listMeta = Array.isArray(item.lists) ? item.lists[0] : item.lists
          activities.push({
            id: `li_${item.id}`,
            title: t('dashboard.listItemActivity', { item: item.title, list: listMeta?.title ?? t('lists.title') }),
            time: item.created_at,
            type: 'list_item',
            href: `/lists/${item.list_id}`,
          })
        })
        activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
        setRecentActivities(activities.slice(0, 12))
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
      if (userErr || !user) { toast.error(t('dashboard.mustSignIn')); return }

      let profile = userProfile
      if (!profile) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
        if (prof) { profile = prof; setUserProfile(prof) }
        else {
          const { data: newProf } = await supabase.from('profiles').upsert({ user_id: user.id, full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent', role: 'owner' }, { onConflict: 'user_id' }).select().single()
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
      toast.success(t('dashboard.createdHousehold', { name: newHouseholdName.trim() }))
      setIsCreateOpen(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('dashboard.failedCreateHousehold'))
    }
  }

  const handleJoinHousehold = async () => {
    if (!joinCode.trim()) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { toast.error(t('dashboard.mustSignIn')); return }

      const res = await fetch(`/api/invite/${encodeURIComponent(joinCode.trim())}`, { method: 'POST' })
      const json = await res.json()
      if (!res.ok || json.error) { toast.error(json.error || t('dashboard.invalidInvite')); return }

      if (json.updatedProfile) setUserProfile(json.updatedProfile)
      if (json.members) useHouseholdStore.getState().setMembers(json.members)
      if (json.household) setCurrentHousehold(json.household)

      toast.success(t('dashboard.joinedHousehold', { name: json.household?.name || 'household' }))
      setIsJoinOpen(false)
      setJoinCode('')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('dashboard.failedJoin'))
    }
  }

  const handleCopyInviteCode = async () => {
    if (currentHousehold?.invite_code) {
      const ok = await copyToClipboard(currentHousehold.invite_code)
      if (ok) toast.success(t('dashboard.inviteCopied'))
      else toast.info(`Code: ${currentHousehold.invite_code}`)
    }
  }

  const completedTasksCount = tasks.filter((t) => t.status === 'completed' || t.status === 'approved').length
  const totalTasksCount = tasks.length
  const completionPercent = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0

  if (!currentHousehold && !loading) {
    return (
      <PageTransition>
        <div className="max-w-2xl mx-auto py-12 sm:py-20 px-4 text-center">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-xl shadow-indigo-500/25 mb-6">
            <Home className="h-8 w-8" />
        </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            {t('dashboard.welcome', { name: userProfile?.full_name?.split(' ')[0] || t('dashboard.welcomeThere') })}
          </h1>
          <p className="text-muted-foreground text-sm mt-2 max-w-md mx-auto">
            {t('dashboard.getStarted')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-10">
            <div className="studio-panel p-6 text-left space-y-4">
              <div className="h-11 w-11 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                <Plus className="h-5 w-5 text-indigo-500" />
              </div>
              <div>
                <h3 className="font-semibold">{t('dashboard.createHousehold')}</h3>
                <p className="text-xs text-muted-foreground mt-1">{t('dashboard.createHouseholdDesc')}</p>
            </div>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogTrigger
                  nativeButton={false}
                  className="w-full"
                  render={
                    <div className="teal-btn-primary w-full py-2.5 text-sm font-semibold rounded-lg cursor-pointer flex items-center justify-center text-center px-4" />
                  }
                >
                  {t('dashboard.createNew')}
              </DialogTrigger>
                <DialogContent className="rounded-xl">
                  <DialogHeader><DialogTitle>{t('dashboard.createHousehold')}</DialogTitle></DialogHeader>
                  <div className="space-y-4 pt-2">
                    <Input placeholder={t('dashboard.householdNamePlaceholder')} value={newHouseholdName} onChange={(e) => setNewHouseholdName(e.target.value)} />
                    <Button onClick={handleCreateHousehold} className="teal-btn-primary w-full h-10">{t('common.create')}</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

            <div className="studio-panel p-6 text-left space-y-4">
              <div className="h-11 w-11 rounded-xl bg-violet-500/10 flex items-center justify-center">
                <Users className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <h3 className="font-semibold">{t('dashboard.joinHousehold')}</h3>
                <p className="text-xs text-muted-foreground mt-1">{t('dashboard.joinHouseholdDesc')}</p>
            </div>
            <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
                <DialogTrigger
                  nativeButton={false}
                  className="w-full"
                  render={
                    <div className="w-full py-2.5 text-sm font-semibold rounded-lg border border-border bg-secondary/50 hover:bg-secondary transition-colors cursor-pointer flex items-center justify-center text-center px-4" />
                  }
                >
                  {t('dashboard.enterCode')}
              </DialogTrigger>
                <DialogContent className="rounded-xl">
                  <DialogHeader><DialogTitle>{t('dashboard.joinHousehold')}</DialogTitle></DialogHeader>
                  <div className="space-y-4 pt-2">
                    <Input placeholder={t('dashboard.inviteCodePlaceholder')} value={joinCode} onChange={(e) => setJoinCode(e.target.value)} className="font-mono" />
                    <Button onClick={handleJoinHousehold} className="teal-btn-primary w-full h-10">{t('dashboard.join')}</Button>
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
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-end gap-2">
          <Button onClick={handleCopyInviteCode} variant="outline" size="sm" className="rounded-lg gap-1.5 text-xs w-full sm:w-auto">
            <Copy className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{t('dashboard.copyInvite')}</span>
          </Button>
          {canPublishTask(userProfile?.role) && (
          <Link href="/tasks" className="w-full sm:w-auto">
            <Button className="teal-btn-primary h-9 px-4 text-xs rounded-lg gap-1.5 w-full sm:w-auto">
              {t('dashboard.addChore')} <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Button>
            </Link>
          )}
        </div>
        <DashboardBento
          greeting={greetingTime}
          userName={userProfile?.full_name || t('common.familyMember')}
          householdName={currentHousehold?.name || ''}
          userProfile={userProfile}
          members={members}
          tasks={tasks}
          events={events}
          lists={lists}
          userPoints={userPoints}
          tasksDueToday={tasksDueTodayCount}
          upcomingEvents={upcomingEventsCount}
          activities={recentActivities}
          completionPercent={completionPercent}
        />
      </div>
    </PageTransition>
  )
}
