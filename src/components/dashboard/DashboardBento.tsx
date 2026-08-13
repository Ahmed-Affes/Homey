'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  CheckSquare,
  CalendarDays,
  ListTodo,
  MessageSquare,
  Users,
  Trophy,
  Zap,
  Clock,
  ArrowRight,
  Activity,
  ChefHat,
  AlertTriangle,
  ShoppingBag,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import type { Task, Event, List } from '@/types/database'
import type { Profile } from '@/types/database'
import { useMemo } from 'react'
import { useTranslation } from '@/components/providers/I18nProvider'
import { PresenceLabel } from '@/components/ui/PresenceIndicator'
import { usePresence } from '@/components/providers/PresenceProvider'
import { MealTonightWidget } from '@/components/meals/MealTonightWidget'

export interface DashboardActivityItem {
  id: string
  title: string
  time: string
  type: 'task' | 'event' | 'list' | 'list_item'
  href: string
}

interface DashboardBentoProps {
  greeting: string
  userName: string
  householdName: string
  userProfile: Profile | null
  members: Profile[]
  tasks: Task[]
  events: Event[]
  lists: List[]
  userPoints: number | null
  tasksDueToday: number | null
  upcomingEvents: number | null
  activities: DashboardActivityItem[]
  completionPercent: number
}

const QUICK_LINKS = [
  { href: '/tasks', key: 'dashboard.chores', icon: CheckSquare, color: 'from-indigo-500/20 to-indigo-500/5', iconColor: 'text-indigo-500' },
  { href: '/calendar', key: 'dashboard.calendar', icon: CalendarDays, color: 'from-violet-500/20 to-violet-500/5', iconColor: 'text-violet-500' },
  { href: '/meals', key: 'dashboard.meals', icon: ChefHat, color: 'from-amber-500/20 to-amber-500/5', iconColor: 'text-amber-500' },
  { href: '/lists', key: 'dashboard.lists', icon: ListTodo, color: 'from-emerald-500/20 to-emerald-500/5', iconColor: 'text-emerald-500' },
  { href: '/chat', key: 'dashboard.chat', icon: MessageSquare, color: 'from-rose-500/20 to-rose-500/5', iconColor: 'text-rose-500' },
] as const

const ACTIVITY_META = {
  task: { icon: CheckSquare, chip: 'dashboard.activityTask', color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
  event: { icon: CalendarDays, chip: 'dashboard.activityEvent', color: 'text-violet-500', bg: 'bg-violet-500/10' },
  list: { icon: ListTodo, chip: 'dashboard.activityList', color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  list_item: { icon: ShoppingBag, chip: 'dashboard.activityListItem', color: 'text-sky-500', bg: 'bg-sky-500/10' },
} as const

function formatActivityWhen(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function DashboardBento({
  greeting,
  userName,
  householdName,
  userProfile,
  members,
  tasks,
  events,
  lists,
  userPoints,
  tasksDueToday,
  upcomingEvents,
  activities,
  completionPercent,
}: DashboardBentoProps) {
  const { t } = useTranslation()
  const { onlineCount } = usePresence()

  const urgentTasks = tasks.filter((task) => task.status === 'pending' || task.status === 'in_progress').slice(0, 4)
  const overdueTasks = tasks.filter((task) => task.overdue_at && task.status !== 'approved')
  const nextEvent = events[0]
  const doneCount = tasks.filter((task) => task.status === 'approved' || task.status === 'completed').length

  const statLabels = useMemo(() => [
    { label: t('dashboard.points'), value: userPoints !== null ? `${userPoints}` : '—', icon: Trophy, accent: 'text-amber-500' },
    { label: t('dashboard.dueToday'), value: tasksDueToday ?? '—', icon: Zap, accent: 'text-indigo-500' },
    { label: t('dashboard.events'), value: upcomingEvents ?? '—', icon: CalendarDays, accent: 'text-violet-500' },
    { label: t('dashboard.family'), value: members.length, icon: Users, accent: 'text-emerald-500' },
  ], [t, userPoints, tasksDueToday, upcomingEvents, members.length])

  return (
    <div className="space-y-3">
      {overdueTasks.length > 0 && (
        <Link href="/tasks" className="block">
          <div className="rounded-xl border border-rose-500/30 bg-gradient-to-r from-rose-500/10 to-transparent px-4 py-3 flex items-center justify-between gap-3 hover:border-rose-500/50 transition-colors">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{t('tasks.overdueCount', { n: overdueTasks.length })}</p>
                <p className="text-[11px] text-muted-foreground truncate">{t('tasks.overdueDesc')}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-rose-500 shrink-0" />
          </div>
        </Link>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Hero + stats */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-8 studio-panel ambient-glow-bg overflow-hidden"
        >
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 border-b border-border/40">
            <UserAvatar
              userId={userProfile?.user_id}
              name={userName}
              src={userProfile?.avatar_url}
              className="h-14 w-14 ring-2 ring-indigo-500/25 shrink-0"
              fallbackClassName="bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{greeting}</p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">{userName}</h2>
              <p className="text-xs text-muted-foreground truncate mt-0.5">{householdName}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-center px-3 py-1.5 rounded-lg bg-secondary/60">
                <p className="text-lg font-semibold font-mono leading-none">{completionPercent}%</p>
                <p className="text-[9px] text-muted-foreground mt-0.5">{t('dashboard.choreProgress')}</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/40">
            {statLabels.map((s) => (
              <div key={s.label} className="px-4 py-3 flex items-center gap-2.5">
                <div className={cn('h-8 w-8 rounded-lg bg-secondary/80 flex items-center justify-center shrink-0', s.accent)}>
                  <s.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold font-mono leading-none">{s.value}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Quick jump */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="lg:col-span-4 studio-panel p-3"
        >
          <p className="section-label mb-2 px-1">{t('dashboard.quickJump')}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_LINKS.map((q) => (
              <Link key={q.href} href={q.href}>
                <div className={cn('group flex items-center gap-2 p-2.5 rounded-xl bg-gradient-to-br border border-border/50 hover:border-indigo-500/30 transition-all', q.color)}>
                  <q.icon className={cn('h-4 w-4 shrink-0', q.iconColor)} />
                  <span className="text-[11px] font-medium truncate">{t(q.key)}</span>
                </div>
              </Link>
            ))}
          </div>
        </motion.div>

        {/* Today's chores */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="lg:col-span-4 studio-panel p-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-sm font-semibold flex items-center gap-1.5"><CheckSquare className="h-4 w-4 text-indigo-500" /> {t('dashboard.todaysChores')}</p>
            <Link href="/tasks"><Button variant="ghost" size="sm" className="h-7 text-[10px]">{t('common.all')}</Button></Link>
          </div>
          {urgentTasks.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">{t('dashboard.allCaughtUp')}</p>
          ) : (
            <div className="space-y-1.5">
              {urgentTasks.map((task) => (
                <Link key={task.id} href="/tasks">
                  <div className="interactive-row p-2.5 text-xs flex justify-between gap-2 items-center">
                    <span className="font-medium truncate">{task.title}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {task.overdue_at && <Badge variant="destructive" className="text-[8px] h-4 px-1">!</Badge>}
                      <Badge variant="secondary" className="text-[9px]">+{task.points}</Badge>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.div>

        {/* Next event */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="lg:col-span-4 studio-panel p-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-sm font-semibold flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-violet-500" /> {t('dashboard.nextUp')}</p>
            <Link href="/calendar"><Button variant="ghost" size="sm" className="h-7 text-[10px]">{t('dashboard.calendar')}</Button></Link>
          </div>
          {nextEvent ? (
            <div className="p-3 rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 to-transparent">
              <p className="text-sm font-semibold">{nextEvent.title}</p>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                <Clock className="h-3 w-3" />
                {new Date(nextEvent.start_time).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground py-4 text-center">{t('dashboard.noUpcomingEvents')}</p>
          )}
        </motion.div>

        <MealTonightWidget />

        {/* Family online — inline strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14 }}
          className="lg:col-span-12 flex flex-wrap items-center gap-x-3 gap-y-2 py-2 px-3 rounded-xl border border-border/50 bg-secondary/20"
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <Users className="h-3.5 w-3.5 text-indigo-500" />
            <span className="text-xs font-semibold">{t('dashboard.familyOnline')}</span>
            <span className="text-[10px] text-muted-foreground">({onlineCount}/{members.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
            {members.map((m) => (
              <Link key={m.id} href={`/profile/${m.user_id}`} className="shrink-0">
                <div className="flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full border border-border/40 bg-background/60 hover:bg-background transition-colors">
                  <UserAvatar userId={m.user_id} name={m.full_name} src={m.avatar_url} className="h-6 w-6" fallbackClassName="bg-indigo-600 text-white text-[8px]" />
                  <span className="text-[11px] font-medium">{m.full_name?.split(' ')[0]}</span>
                  <PresenceLabel userId={m.user_id} />
                </div>
              </Link>
            ))}
          </div>
          <Link href="/family" className="shrink-0">
            <Button variant="ghost" size="sm" className="h-7 text-[10px] gap-1 px-2">{t('dashboard.roster')} <ArrowRight className="h-3 w-3" /></Button>
          </Link>
        </motion.div>

        {/* Lists + Activity — same row, no dead space */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="lg:col-span-4 studio-panel p-4 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2.5 shrink-0">
            <p className="text-sm font-semibold flex items-center gap-1.5"><ListTodo className="h-4 w-4 text-emerald-500" /> {t('dashboard.lists')}</p>
            <Link href="/lists"><Button variant="ghost" size="sm" className="h-7 text-[10px]">{t('common.all')}</Button></Link>
          </div>
          {lists.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">{t('dashboard.noListsYet')}</p>
          ) : (
            <div className="space-y-1 flex-1">
              {lists.slice(0, 5).map((l) => (
                <Link key={l.id} href={`/lists/${l.id}`}>
                  <div className="interactive-row p-2 text-xs flex justify-between gap-2">
                    <span className="truncate font-medium">{l.title}</span>
                    <Badge variant="outline" className="text-[9px] capitalize shrink-0">{l.type}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }} className="lg:col-span-8 studio-panel p-4">
          <p className="text-sm font-semibold flex items-center gap-1.5 mb-2.5"><Activity className="h-4 w-4 text-indigo-500" /> {t('dashboard.recentActivity')}</p>
          {activities.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">{t('dashboard.activityHint')}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activities.slice(0, 6).map((a) => {
                const meta = ACTIVITY_META[a.type]
                const Icon = meta.icon
                return (
                  <Link key={a.id} href={a.href}>
                    <div className="interactive-row p-2.5 flex gap-2.5 h-full">
                      <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center shrink-0', meta.bg)}>
                        <Icon className={cn('h-4 w-4', meta.color)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Badge variant="outline" className="text-[8px] h-4 px-1.5 mb-1 font-normal border-border/60">
                          {t(meta.chip)}
                        </Badge>
                        <p className="font-medium text-[11px] leading-snug line-clamp-2">{a.title}</p>
                        <p className="text-muted-foreground text-[10px] mt-0.5 font-mono">{formatActivityWhen(a.time)}</p>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
