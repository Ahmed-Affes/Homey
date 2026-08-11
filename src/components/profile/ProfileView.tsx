'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Crown, Medal, Award, CheckSquare, Clock, TrendingUp, Trophy, History, MessageSquare } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import type { Profile, Task, PointsTransaction } from '@/types/database'
import { getDirectMessageHref } from '@/lib/chat/dm'

interface LeaderboardMember {
  profile: Profile
  points: number
  rank: number
}

interface ProfileViewProps {
  profile: Profile | null
  userRank: number | null
  totalPoints: number
  completedTasksCount: number
  pendingTasksCount: number
  completionRate: number
  tasks: Task[]
  transactions: PointsTransaction[]
  leaderboard: LeaderboardMember[]
  targetUserId: string
  currentUserId?: string
}

type Tab = 'overview' | 'tasks' | 'ledger'

export function ProfileView({
  profile,
  userRank,
  totalPoints,
  completedTasksCount,
  pendingTasksCount,
  completionRate,
  tasks,
  transactions,
  leaderboard,
  targetUserId,
  currentUserId,
}: ProfileViewProps) {
  const [tab, setTab] = useState<Tab>('overview')
  const router = useRouter()

  const top3 = leaderboard.slice(0, 3)
  const isTarget = (p: Profile) => p.user_id === targetUserId || p.id === targetUserId
  const isOwnProfile = !currentUserId || profile?.user_id === currentUserId

  return (
    <div className="space-y-6 max-w-4xl mx-auto min-w-0 w-full">
      {/* Hero banner */}
      <div className="studio-panel overflow-hidden relative">
        <div className="h-24 sm:h-32 bg-gradient-to-r from-indigo-500/20 via-violet-500/15 to-transparent" />
        <div className="px-5 sm:px-8 pb-6 -mt-12 sm:-mt-14 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="relative shrink-0">
            <Avatar className="h-24 w-24 ring-4 ring-background shadow-xl">
              <AvatarImage src={profile?.avatar_url || ''} />
              <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-2xl">
                {profile?.full_name?.slice(0, 2).toUpperCase() || '?'}
              </AvatarFallback>
            </Avatar>
            {userRank === 1 && (
              <div className="absolute -top-1 -right-1 h-8 w-8 rounded-full bg-amber-500 flex items-center justify-center shadow-lg">
                <Crown className="h-4 w-4 text-white" />
              </div>
            )}
          </div>
          <div className="flex-1 pb-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold truncate">{profile?.full_name || 'Member'}</h1>
              {userRank && (
                <Badge className="teal-badge text-[10px] gap-1"><Trophy className="h-3 w-3" /> Rank #{userRank}</Badge>
              )}
            </div>
            <Badge variant="secondary" className="text-[10px] capitalize mt-1">{profile?.role || 'Member'}</Badge>
          </div>
          {!isOwnProfile && profile?.user_id && (
            <Button
              className="teal-btn-primary rounded-lg gap-2 h-9 shrink-0 self-start sm:self-end"
              onClick={() => router.push(getDirectMessageHref(profile.user_id))}
            >
              <MessageSquare className="h-4 w-4" /> Message
            </Button>
          )}
          <div className="flex flex-wrap gap-4 sm:gap-6 sm:ml-auto">
            {[
              { label: 'Points', value: totalPoints, icon: Award, color: 'text-amber-500' },
              { label: 'Done', value: completedTasksCount, icon: CheckSquare, color: 'text-emerald-500' },
              { label: 'Rate', value: `${completionRate}%`, icon: TrendingUp, color: 'text-indigo-500' },
            ].map((s) => (
              <div key={s.label} className="text-center min-w-[4.5rem]">
                <s.icon className={cn('h-4 w-4 mx-auto mb-0.5', s.color)} />
                <p className="text-lg font-semibold font-mono">{s.value}</p>
                <p className="text-[9px] text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
          </div>
        </div>
      </div>

      {/* Tab pills */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-secondary/50 w-full sm:w-fit max-w-full">
        {([
          ['overview', 'Leaderboard', Trophy],
          ['tasks', `Chores (${tasks.length})`, CheckSquare],
          ['ledger', `Points (${transactions.length})`, History],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
              tab === id ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Podium */}
          {top3.length > 0 && (
            <div className="studio-panel p-6">
              <p className="section-label mb-6 text-center">Household leaderboard</p>
              <div className="flex items-end justify-center gap-3 sm:gap-6">
                {[1, 0, 2].map((idx) => {
                  const item = top3[idx]
                  if (!item) return <div key={idx} className="w-20" />
                  const heights = ['h-28', 'h-36', 'h-22']
                  const medals = [Medal, Crown, Medal]
                  const MedalIcon = medals[idx]
                  const colors = ['text-slate-400', 'text-amber-500', 'text-amber-700']
                  return (
                    <motion.div
                      key={item.profile.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="flex flex-col items-center"
                    >
                      <Avatar className={cn('ring-2 ring-indigo-500/20 mb-2', idx === 1 ? 'h-14 w-14' : 'h-11 w-11')}>
                        <AvatarImage src={item.profile.avatar_url || ''} />
                        <AvatarFallback className="bg-indigo-600 text-white text-xs">{item.profile.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <MedalIcon className={cn('h-5 w-5 mb-1', colors[idx])} />
                      <p className="text-xs font-medium truncate max-w-[80px] text-center">{item.profile.full_name?.split(' ')[0]}</p>
                      <p className="text-[10px] text-amber-500 font-mono">{item.points} pts</p>
                      <div className={cn('w-16 sm:w-20 rounded-t-lg bg-gradient-to-t from-indigo-500/20 to-indigo-500/5 mt-2 flex items-end justify-center pb-2', heights[idx])}>
                        <span className="text-lg font-bold font-mono text-indigo-500">#{item.rank}</span>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {leaderboard.map((item) => (
              <div
                key={item.profile.id}
                className={cn(
                  'interactive-row flex items-center justify-between p-3',
                  isTarget(item.profile) && 'ring-1 ring-indigo-500/30 bg-indigo-500/5'
                )}
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-mono text-muted-foreground w-6">#{item.rank}</span>
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={item.profile.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white text-[10px]">{item.profile.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{item.profile.full_name} {isTarget(item.profile) && <span className="text-[10px] text-indigo-500">(you)</span>}</p>
                    <p className="text-[10px] text-muted-foreground capitalize">{item.profile.role}</p>
                  </div>
                </div>
                <Badge variant="secondary" className="text-xs font-mono text-amber-600">+{item.points} pts</Badge>
                {item.profile.user_id !== currentUserId && (
                  <div className="flex gap-1 ml-2 shrink-0">
                    <Link href={`/profile/${item.profile.user_id}`}>
                      <Button variant="ghost" size="sm" className="h-7 text-[10px]">View</Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] text-indigo-500"
                      onClick={() => router.push(getDirectMessageHref(item.profile.user_id))}
                    >
                      Message
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="space-y-2">
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">No chores assigned yet.</p>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="interactive-row p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{task.title}</p>
                  {task.due_date && (
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3" /> Due {new Date(task.due_date).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="secondary" className="text-[10px]">+{task.points}</Badge>
                  <Badge className="teal-badge text-[10px] capitalize">{task.status.replace('_', ' ')}</Badge>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="relative pl-4 border-l-2 border-indigo-500/20 space-y-4 ml-2">
          {transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8">No points history yet.</p>
          ) : (
            transactions.map((tx, i) => (
              <motion.div
                key={tx.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="relative pl-4"
              >
                <div className="absolute -left-[21px] top-1.5 h-3 w-3 rounded-full bg-indigo-500 ring-4 ring-background" />
                <div className="studio-panel p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{tx.reason || 'Points awarded'}</p>
                    <p className="text-[10px] text-muted-foreground">{new Date(tx.created_at).toLocaleString()}</p>
                  </div>
                  <span className="text-sm font-semibold font-mono text-amber-500">+{tx.points}</span>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
