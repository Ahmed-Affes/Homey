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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getRoleLabelI18n } from '@/lib/roles'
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

interface ActivityItem {
  id: string
  title: string
  time: string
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
  activities: ActivityItem[]
  completionPercent: number
}

const QUICK_LINK_KEYS = [
  { href: '/tasks', key: 'dashboard.chores', icon: CheckSquare, color: 'bg-indigo-500/10 text-indigo-500' },
  { href: '/calendar', key: 'dashboard.calendar', icon: CalendarDays, color: 'bg-violet-500/10 text-violet-500' },
  { href: '/meals', key: 'dashboard.meals', icon: ChefHat, color: 'bg-amber-500/10 text-amber-500' },
  { href: '/lists', key: 'dashboard.lists', icon: ListTodo, color: 'bg-emerald-500/10 text-emerald-500' },
  { href: '/chat', key: 'dashboard.chat', icon: MessageSquare, color: 'bg-rose-500/10 text-rose-500' },
] as const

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
  const nextEvent = events[0]
  const urgentTasks = tasks.filter((task) => task.status === 'pending' || task.status === 'in_progress').slice(0, 3)
  const doneCount = tasks.filter((task) => task.status === 'approved' || task.status === 'completed').length

  const statLabels = useMemo(() => [
    { label: t('dashboard.points'), value: userPoints !== null ? `${userPoints}` : '—', icon: Trophy },
    { label: t('dashboard.dueToday'), value: tasksDueToday ?? '—', icon: Zap },
    { label: t('dashboard.events'), value: upcomingEvents ?? '—', icon: CalendarDays },
    { label: t('dashboard.family'), value: members.length, icon: Users },
  ], [t, userPoints, tasksDueToday, upcomingEvents, members.length])

  return (
    <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-3 auto-rows-min">
      {/* Hero bento — spans wide */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="md:col-span-6 lg:col-span-8 studio-panel ambient-glow-bg p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <UserAvatar
            userId={userProfile?.user_id}
            name={userName}
            src={userProfile?.avatar_url}
            className="h-12 w-12 ring-2 ring-indigo-500/20 shrink-0"
            fallbackClassName="bg-gradient-to-br from-indigo-500 to-violet-600 text-white"
          />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{greeting}</p>
            <h2 className="text-lg sm:text-xl font-semibold truncate">{userName}</h2>
            <p className="text-xs text-muted-foreground truncate">{householdName}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {statLabels.map((s) => (
            <div key={s.label} className="p-3 rounded-lg bg-secondary/50 text-center">
              <s.icon className="h-4 w-4 mx-auto text-indigo-500 mb-1" />
              <p className="text-lg font-semibold font-mono">{s.value}</p>
              <p className="text-[10px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Quick actions */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="md:col-span-6 lg:col-span-4 studio-panel p-4"
      >
        <p className="section-label mb-3">{t('dashboard.quickJump')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {QUICK_LINK_KEYS.map((q) => (
            <Link key={q.href} href={q.href}>
              <div className="p-3 rounded-lg border border-border/60 hover:border-indigo-500/30 hover:bg-secondary/40 transition-all text-center">
                <div className={cn('h-8 w-8 rounded-lg mx-auto flex items-center justify-center mb-1.5', q.color)}>
                  <q.icon className="h-4 w-4" />
                </div>
                <p className="text-[11px] font-medium">{t(q.key)}</p>
              </div>
            </Link>
          ))}
        </div>
      </motion.div>

      {/* Today's chores */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="md:col-span-3 lg:col-span-4 studio-panel p-4 min-h-[180px]"
      >
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold flex items-center gap-1.5"><CheckSquare className="h-4 w-4 text-indigo-500" /> {t('dashboard.todaysChores')}</p>
          <Link href="/tasks"><Button variant="ghost" size="sm" className="h-7 text-[10px] text-indigo-500">{t('common.all')}</Button></Link>
        </div>
        {urgentTasks.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">{t('dashboard.allCaughtUp')}</p>
        ) : (
          <div className="space-y-2">
            {urgentTasks.map((t) => (
              <div key={t.id} className="interactive-row p-2.5 text-xs flex justify-between gap-2">
                <span className="font-medium truncate">{t.title}</span>
                <Badge variant="secondary" className="text-[9px] shrink-0">+{t.points}</Badge>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Next event */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
        className="md:col-span-3 lg:col-span-4 studio-panel p-4 min-h-[180px]"
      >
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-violet-500" /> {t('dashboard.nextUp')}</p>
          <Link href="/calendar"><Button variant="ghost" size="sm" className="h-7 text-[10px] text-indigo-500">{t('dashboard.calendar')}</Button></Link>
        </div>
        {nextEvent ? (
          <div className="space-y-2">
            <div className="p-3 rounded-lg border-l-[3px] border-indigo-500 bg-indigo-500/5">
              <p className="text-sm font-medium">{nextEvent.title}</p>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                <Clock className="h-3 w-3" />
                {new Date(nextEvent.start_time).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground py-6 text-center">{t('dashboard.noUpcomingEvents')}</p>
        )}
      </motion.div>

      {/* Tonight's dinner + wishes */}
      <MealTonightWidget />

      {/* Completion ring */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.14 }}
        className="md:col-span-3 lg:col-span-4 studio-panel p-4 flex flex-col items-center justify-center min-h-[180px]"
      >
        <p className="section-label mb-2 self-start">{t('dashboard.choreProgress')}</p>
        <div className="relative h-20 w-20">
          <svg className="-rotate-90 h-20 w-20">
            <circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
            <circle cx="40" cy="40" r="34" fill="none" stroke="#6366f1" strokeWidth="6" strokeDasharray={213.6} strokeDashoffset={213.6 - (completionPercent / 100) * 213.6} strokeLinecap="round" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold font-mono">{completionPercent}%</span>
        </div>
        <p className="text-[10px] text-muted-foreground mt-2">{t('dashboard.done', { done: doneCount, total: tasks.length })}</p>
      </motion.div>

      {/* Family avatars strip */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.16 }}
        className="md:col-span-6 lg:col-span-8 studio-panel p-4"
      >
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold flex items-center gap-1.5">
            <Users className="h-4 w-4 text-indigo-500" /> {t('dashboard.familyOnline')}
            <span className="text-[10px] font-normal text-muted-foreground">({onlineCount}/{members.length})</span>
          </p>
          <Link href="/family"><Button variant="ghost" size="sm" className="h-7 text-[10px] text-indigo-500 gap-1">{t('dashboard.roster')} <ArrowRight className="h-3 w-3" /></Button></Link>
        </div>
        <div className="flex flex-wrap gap-3">
          {members.map((m) => (
            <Link key={m.id} href={`/profile/${m.user_id}`}>
              <div className="flex items-center gap-2 p-2 rounded-lg hover:bg-secondary/50 transition-colors">
                <UserAvatar
                  userId={m.user_id}
                  name={m.full_name}
                  src={m.avatar_url}
                  className="h-9 w-9"
                  fallbackClassName="bg-indigo-600 text-white text-[10px]"
                />
                <div>
                  <p className="text-xs font-medium">{m.full_name?.split(' ')[0]}</p>
                  <PresenceLabel userId={m.user_id} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </motion.div>

      {/* Lists snapshot */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18 }}
        className="md:col-span-3 lg:col-span-4 studio-panel p-4"
      >
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold flex items-center gap-1.5"><ListTodo className="h-4 w-4 text-emerald-500" /> {t('dashboard.lists')}</p>
          <Link href="/lists"><Button variant="ghost" size="sm" className="h-7 text-[10px] text-indigo-500">{t('common.all')}</Button></Link>
        </div>
        {lists.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">{t('dashboard.noListsYet')}</p>
        ) : (
          <div className="space-y-1.5">
            {lists.slice(0, 4).map((l) => (
              <Link key={l.id} href={`/lists/${l.id}`}>
                <div className="interactive-row p-2 text-xs flex justify-between">
                  <span className="truncate font-medium">{l.title}</span>
                  <Badge variant="outline" className="text-[9px] capitalize shrink-0">{l.type}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </motion.div>

      {/* Activity feed — full width */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="md:col-span-6 lg:col-span-12 studio-panel p-4"
      >
        <p className="text-sm font-semibold flex items-center gap-1.5 mb-3"><Activity className="h-4 w-4 text-indigo-500" /> {t('dashboard.recentActivity')}</p>
        {activities.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">{t('dashboard.activityHint')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {activities.slice(0, 4).map((a) => (
              <div key={a.id} className="interactive-row p-2.5 text-[11px]">
                <p className="font-medium truncate">{a.title}</p>
                <p className="text-muted-foreground font-mono mt-0.5">{new Date(a.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  )
}
