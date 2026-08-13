'use client'

import { useMemo, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Clock,
  Award,
  AlertTriangle,
  Trophy,
  Users,
  Zap,
  ShieldCheck,
  CheckCircle2,
  Play,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Task } from '@/types/database'
import type { Profile, UserRole } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'
import {
  getAssigneeRecord,
  creatorName,
  assigneesAwaitingApproval,
  assigneeProgress,
  getTaskColumnForUser,
  isTaskOpenForAssignee,
  isPublisherPartialComplete,
  isPublisherFullyRewarded,
  publisherSummary,
  canReviewTask,
} from '@/lib/tasks/taskHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'

type ColumnId = 'pending' | 'in_progress' | 'completed' | 'approved'

type ColumnDef = { id: ColumnId; label: string; mobileLabel: string; accent: string; dot: string }

const COLUMN_STYLE: Record<ColumnId, { accent: string; dot: string }> = {
  pending: { accent: 'border-t-slate-400', dot: 'bg-slate-400' },
  in_progress: { accent: 'border-t-indigo-500', dot: 'bg-indigo-500' },
  completed: { accent: 'border-t-amber-500', dot: 'bg-amber-500' },
  approved: { accent: 'border-t-emerald-500', dot: 'bg-emerald-500' },
}

function buildColumns(t: (key: string) => string): ColumnDef[] {
  return [
    { id: 'pending', label: t('tasks.colTodo'), mobileLabel: t('tasks.colTodo'), ...COLUMN_STYLE.pending },
    { id: 'in_progress', label: t('tasks.colInProgress'), mobileLabel: t('tasks.colActive'), ...COLUMN_STYLE.in_progress },
    { id: 'completed', label: t('tasks.colReview'), mobileLabel: t('tasks.colReviewShort'), ...COLUMN_STYLE.completed },
    { id: 'approved', label: t('tasks.colDone'), mobileLabel: t('tasks.colDoneShort'), ...COLUMN_STYLE.approved },
  ]
}

const PRIORITY_STYLES = {
  high: 'border-l-rose-500 bg-rose-500/5',
  medium: 'border-l-amber-500 bg-amber-500/5',
  low: 'border-l-slate-400 bg-secondary/30',
}

interface TaskKanbanViewProps {
  tasks: Task[]
  archivedTasks?: Task[]
  members: Profile[]
  currentUserId?: string
  currentUserRole?: UserRole | string | null
  searchQuery: string
  onSearchChange: (q: string) => void
  onStartTask: (task: Task) => void
  onCompleteRequest: (task: Task) => void
  onApproveRequest?: (task: Task) => void
  onTaskClick?: (task: Task) => void
  loading?: boolean
}

function TaskCard({
  task,
  col,
  members,
  currentUserId,
  currentUserRole,
  idx,
  onStartTask,
  onCompleteRequest,
  onApproveRequest,
  onTaskClick,
  t,
}: {
  task: Task
  col: ColumnDef
  members: Profile[]
  currentUserId?: string
  currentUserRole?: UserRole | string | null
  idx: number
  onStartTask: (task: Task) => void
  onCompleteRequest: (task: Task) => void
  onApproveRequest?: (task: Task) => void
  onTaskClick?: (task: Task) => void
  t: (key: string, params?: Record<string, string | number>) => string
}) {
  const myAssignee = getAssigneeRecord(task, currentUserId)
  const canReview = canReviewTask(task, currentUserId, currentUserRole)
  const awaitingCount = assigneesAwaitingApproval(task).length
  const progress = assigneeProgress(task.assignees)
  const publisherPartial = isPublisherPartialComplete(task, currentUserId, currentUserRole)
  const publisherDone = isPublisherFullyRewarded(task, currentUserId, currentUserRole)
  const pubSummary = publisherSummary(task)
  const publisher = creatorName(task, members)
  const isOverdue =
    (task.overdue_at || (task.due_date && new Date(task.due_date) < new Date())) &&
    col.id !== 'approved' &&
    col.id !== 'completed'
  const myPenalty = myAssignee?.penalty_points ?? 0

  return (
    <motion.div
      key={task.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.03, duration: 0.25 }}
      className={cn(
        'rounded-lg border border-border/60 border-l-[3px] bg-card hover:shadow-md transition-shadow overflow-hidden',
        PRIORITY_STYLES[task.priority]
      )}
    >
      <button
        type="button"
        onClick={() => onTaskClick?.(task)}
        className="w-full text-left p-3 space-y-2 hover:bg-secondary/20 transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-foreground leading-snug">{task.title}</p>
          <span className="shrink-0 flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded-md">
            <Award className="h-3 w-3" /> {task.points}
          </span>
        </div>
        {task.description && (
          <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">{task.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {task.due_date && (
            <span className={cn('text-[10px] flex items-center gap-0.5', isOverdue ? 'text-rose-500 font-medium' : 'text-muted-foreground')}>
              <Clock className="h-3 w-3" />
              {new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          )}
          <Badge variant="outline" className="text-[9px] capitalize h-4 px-1">{task.priority}</Badge>
          {progress.total > 1 && (
            <Badge variant="outline" className="text-[9px] h-4 px-1">
              {t('tasks.assigneeProgress', { done: progress.approved, total: progress.total })}
            </Badge>
          )}
          {isOverdue && (
            <Badge className="text-[9px] h-4 px-1 bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25">
              {task.overdue_at ? t('tasks.overduePenalty', { n: myPenalty || Math.max(1, Math.floor(task.points / 2)) }) : t('tasks.overdue')}
            </Badge>
          )}
          {canReview && awaitingCount > 0 && col.id !== 'completed' && (
            <Badge className="text-[9px] h-4 px-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25">
              {t('tasks.approvalsWaiting', { n: awaitingCount })}
            </Badge>
          )}
          {publisher && (
            <span className="text-[9px] text-muted-foreground truncate max-w-[120px]">
              {t('tasks.byPublisher', { name: publisher.split(' ')[0] })}
            </span>
          )}
        </div>
        {task.assignees && task.assignees.length > 0 && (
          <div className="flex items-center gap-1 pt-0.5">
            {task.assignees.slice(0, 3).map((a) => {
              const m = members.find((mem) => mem.user_id === a.user_id)
              return (
                <UserAvatar
                  key={a.user_id}
                  userId={a.user_id}
                  name={m?.full_name}
                  src={m?.avatar_url}
                  className="h-5 w-5 ring-1 ring-background"
                  fallbackClassName="text-[8px] bg-indigo-600 text-white"
                />
              )
            })}
          </div>
        )}
        <div className="flex items-center gap-1 text-[10px] text-indigo-500 pt-0.5">
          {t('tasks.viewDetails')} <ChevronRight className="h-3 w-3" />
        </div>
      </button>

      <div className="px-3 pb-3 pt-0">
        {col.id === 'pending' && myAssignee?.status === 'pending' && (
          <Button size="sm" variant="outline" className="w-full h-8 text-[11px] rounded-md gap-1" onClick={() => onStartTask(task)}>
            <Play className="h-3 w-3" /> {t('tasks.start')}
          </Button>
        )}
        {col.id === 'in_progress' && myAssignee?.status === 'in_progress' && (
          <Button size="sm" className="w-full h-8 text-[11px] teal-btn-primary rounded-md" onClick={() => onCompleteRequest(task)}>
            {t('tasks.markComplete')}
          </Button>
        )}
        {col.id === 'completed' && canReview && awaitingCount > 0 && (
          <Button
            size="sm"
            className="w-full h-8 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-md gap-1"
            onClick={() => onApproveRequest?.(task)}
          >
            <ShieldCheck className="h-3 w-3" /> {awaitingCount > 1 ? t('tasks.reviewCompletions', { n: awaitingCount }) : t('tasks.approveAward')}
          </Button>
        )}
        {col.id === 'completed' && myAssignee?.status === 'completed' && !canReview && (
          <p className="text-[10px] text-center text-muted-foreground py-1">{t('tasks.waitingParent')}</p>
        )}
        {col.id === 'completed' && !myAssignee && !canReview && (
          <p className="text-[10px] text-center text-muted-foreground py-1">{t('tasks.waitingParent')}</p>
        )}
        {col.id === 'approved' && publisherPartial && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium py-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> {t('tasks.publisherRewarded', { done: pubSummary.approved, total: pubSummary.total })}
            </div>
            {pubSummary.stillWorking > 0 && (
              <p className="text-[10px] text-center text-muted-foreground px-1">
                {t('tasks.publisherStillWorking', { n: pubSummary.stillWorking })}
              </p>
            )}
          </div>
        )}
        {col.id === 'approved' && publisherDone && (
          <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium py-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> {t('tasks.allMembersRewarded')}
          </div>
        )}
        {col.id === 'approved' && myAssignee?.status === 'approved' && !publisherPartial && !publisherDone && (
          <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium py-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> {t('tasks.pointsAwarded')}
          </div>
        )}
        {col.id === 'pending' && canReview && !myAssignee && pubSummary.stillWorking > 0 && pubSummary.approved === 0 && (
          <p className="text-[10px] text-center text-muted-foreground py-1">{t('tasks.publisherWaitingStart', { n: pubSummary.stillWorking })}</p>
        )}
      </div>
    </motion.div>
  )
}

function ColumnPanel({
  col,
  tasks,
  members,
  currentUserId,
  currentUserRole,
  onStartTask,
  onCompleteRequest,
  onApproveRequest,
  onTaskClick,
  className,
  t,
}: {
  col: ColumnDef
  tasks: Task[]
  members: Profile[]
  currentUserId?: string
  currentUserRole?: UserRole | string | null
  onStartTask: (task: Task) => void
  onCompleteRequest: (task: Task) => void
  onApproveRequest?: (task: Task) => void
  onTaskClick?: (task: Task) => void
  className?: string
  t: (key: string, params?: Record<string, string | number>) => string
}) {
  return (
    <div className={cn('studio-panel border-t-[3px] flex flex-col', col.accent, className)}>
      <div className="p-3 border-b border-border/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className={cn('h-2 w-2 rounded-full shrink-0', col.dot)} />
          <span className="text-xs font-semibold text-foreground truncate">{col.label}</span>
        </div>
        <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-mono shrink-0">{tasks.length}</Badge>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-[80px] lg:max-h-[calc(100vh-16rem)]">
        {tasks.length === 0 ? (
          <div className="py-10 px-3 text-center">
            <p className="text-[11px] text-muted-foreground">{t('tasks.noChoresHere')}</p>
          </div>
        ) : (
          tasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              col={col}
              members={members}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              idx={idx}
              onStartTask={onStartTask}
              onCompleteRequest={onCompleteRequest}
              onApproveRequest={onApproveRequest}
              onTaskClick={onTaskClick}
              t={t}
            />
          ))
        )}
      </div>
    </div>
  )
}

export function TaskKanbanView({
  tasks,
  archivedTasks = [],
  members,
  currentUserId,
  currentUserRole,
  searchQuery,
  onSearchChange,
  onStartTask,
  onCompleteRequest,
  onApproveRequest,
  onTaskClick,
  loading,
}: TaskKanbanViewProps) {
  const { t } = useTranslation()
  const [mobileColumn, setMobileColumn] = useState<ColumnId>('pending')
  const COLUMNS = useMemo(() => buildColumns(t), [t])

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return tasks.filter(
      (t) => t.title.toLowerCase().includes(q) || (t.description?.toLowerCase().includes(q) ?? false)
    )
  }, [tasks, searchQuery])

  const byColumn = useMemo(() => {
    const map: Record<ColumnId, Task[]> = { pending: [], in_progress: [], completed: [], approved: [] }
    filtered.forEach((task) => {
      const col = getTaskColumnForUser(task, currentUserId, currentUserRole)
      if (map[col]) map[col].push(task)
    })
    return map
  }, [filtered, currentUserId, currentUserRole])

  useEffect(() => {
    const firstWithTasks = COLUMNS.find((c) => byColumn[c.id].length > 0)
    if (firstWithTasks && byColumn[mobileColumn].length === 0) {
      setMobileColumn(firstWithTasks.id)
    }
  }, [byColumn, COLUMNS, mobileColumn])

  const totalPoints = useMemo(
    () =>
      filtered
        .filter((t) => isTaskOpenForAssignee(t, currentUserId))
        .reduce((s, t) => s + t.points, 0),
    [filtered, currentUserId]
  )

  const overdueCount = useMemo(() => {
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    return filtered.filter((t) => {
      if (!t.due_date || new Date(t.due_date) >= now) return false
      const col = getTaskColumnForUser(t, currentUserId, currentUserRole)
      return col !== 'approved' && col !== 'completed'
    }).length
  }, [filtered, currentUserId, currentUserRole])

  const memberWorkload = useMemo(() => {
    return members
      .map((m) => ({
        member: m,
        count: filtered.filter((t) => t.assignees?.some((a) => a.user_id === m.user_id) && isTaskOpenForAssignee(t, m.user_id)).length,
      }))
      .sort((a, b) => b.count - a.count)
  }, [members, filtered])

  const activeCol = COLUMNS.find((c) => c.id === mobileColumn)!

  return (
    <div className="flex flex-col xl:flex-row gap-4 min-w-0">
      <div className="flex-1 min-w-0 space-y-3">
        {/* Toolbar */}
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('tasks.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 h-9 rounded-lg"
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-indigo-500" /> {t('tasks.choresCount', { n: filtered.length })}</span>
            <span className="flex items-center gap-1"><Award className="h-3.5 w-3.5 text-amber-500" /> {t('tasks.ptsOpen', { n: totalPoints })}</span>
            {overdueCount > 0 && (
              <span className="flex items-center gap-1 text-rose-500 font-medium">
                <AlertTriangle className="h-3.5 w-3.5" /> {t('tasks.overdueCount', { n: overdueCount })}
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="studio-panel p-16 text-center text-muted-foreground text-sm animate-pulse">{t('tasks.loadingBoard')}</div>
        ) : (
          <>
            {/* Mobile: scrollable stage pills */}
            <div className="lg:hidden sticky top-[4.5rem] z-10 -mx-1 px-1 py-2 bg-background/90 backdrop-blur-md border-b border-border/50">
              <div className="flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {COLUMNS.map((col) => {
                  const count = byColumn[col.id].length
                  const active = mobileColumn === col.id
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setMobileColumn(col.id)}
                      className={cn(
                        'flex items-center gap-2 shrink-0 snap-start px-4 py-2.5 rounded-full border transition-all min-h-[44px]',
                        active
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-500/25'
                          : 'bg-card text-foreground border-border/70 hover:border-indigo-500/30'
                      )}
                    >
                      <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', active ? 'bg-white' : col.dot)} />
                      <span className="text-sm font-semibold whitespace-nowrap">{col.mobileLabel}</span>
                      <span
                        className={cn(
                          'min-w-[1.35rem] h-6 px-2 rounded-full text-xs font-bold inline-flex items-center justify-center',
                          active ? 'bg-white/20 text-white' : 'bg-secondary text-foreground'
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Mobile: single column */}
            <div className="lg:hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={mobileColumn}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <ColumnPanel
                    col={activeCol}
                    tasks={byColumn[mobileColumn]}
                    members={members}
                    currentUserId={currentUserId}
                    currentUserRole={currentUserRole}
                    onStartTask={onStartTask}
                    onCompleteRequest={onCompleteRequest}
                    onApproveRequest={onApproveRequest}
                    onTaskClick={onTaskClick}
                    t={t}
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Desktop: 4-column grid */}
            <div className="hidden lg:grid lg:grid-cols-4 gap-3">
              {COLUMNS.map((col) => (
                <ColumnPanel
                  key={col.id}
                  col={col}
                  tasks={byColumn[col.id]}
                  members={members}
                  currentUserId={currentUserId}
                  currentUserRole={currentUserRole}
                  onStartTask={onStartTask}
                  onCompleteRequest={onCompleteRequest}
                  onApproveRequest={onApproveRequest}
                  onTaskClick={onTaskClick}
                  t={t}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Sidebar — desktop only */}
      <div className="hidden xl:block xl:w-64 shrink-0 space-y-4">
        <div className="studio-panel p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" />
            <p className="text-sm font-semibold">{t('tasks.pointsPool')}</p>
          </div>
          <p className="text-2xl font-semibold font-mono text-indigo-500">{totalPoints} pts</p>
          <p className="text-[11px] text-muted-foreground">{t('tasks.pointsPoolDesc')}</p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {COLUMNS.map((col) => (
              <div key={col.id} className="p-2 rounded-lg bg-secondary/50 text-center">
                <p className="text-lg font-semibold font-mono">{byColumn[col.id].length}</p>
                <p className="text-[9px] text-muted-foreground">{col.mobileLabel}</p>
              </div>
            ))}
          </div>
        </div>

        {overdueCount > 0 && (
          <div className="studio-panel p-4 border-rose-500/20 bg-rose-500/5 space-y-2">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              <p className="text-sm font-semibold">{t('tasks.overdueCount', { n: overdueCount })}</p>
            </div>
            <p className="text-[11px] text-muted-foreground">{t('tasks.overdueDesc')}</p>
          </div>
        )}

        {archivedTasks.length > 0 && (
          <div className="studio-panel p-4 space-y-2">
            <p className="section-label">{t('tasks.history')}</p>
            <p className="text-[11px] text-muted-foreground">{t('tasks.historyDesc')}</p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {archivedTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onTaskClick?.(task)}
                  className="w-full text-left p-2 rounded-lg bg-secondary/40 hover:bg-secondary/60 text-xs flex justify-between gap-2"
                >
                  <span className="truncate font-medium line-through opacity-70">{task.title}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {task.archived_at ? new Date(task.archived_at).toLocaleDateString() : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {members.length > 0 && (
          <div className="studio-panel p-4 space-y-3 flex flex-col">
            <p className="section-label flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {t('tasks.workload')}</p>
            <div className="space-y-2.5">
              {memberWorkload.map(({ member, count }) => {
                const maxCount = Math.max(...memberWorkload.map((w) => w.count), 1)
                const pct = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0
                return (
                  <div key={member.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar
                          userId={member.user_id}
                          name={member.full_name}
                          src={member.avatar_url}
                          className="h-6 w-6"
                          fallbackClassName="text-[9px] bg-indigo-600 text-white"
                        />
                        <span className="text-xs font-medium truncate">{member.full_name?.split(' ')[0]}</span>
                      </div>
                      <span className="text-xs font-mono text-muted-foreground shrink-0">{t('tasks.openCount', { n: count })}</span>
                    </div>
                    <div className="h-1 rounded-full bg-secondary/80 overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all', count > 0 ? 'bg-indigo-500' : 'bg-transparent')}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            {memberWorkload.length > 0 && (
              <div className="pt-2 mt-auto border-t border-border/50 space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-muted-foreground">{t('tasks.workloadTotal')}</span>
                  <span className="font-mono font-semibold">
                    {memberWorkload.reduce((s, w) => s + w.count, 0)} {t('tasks.workloadOpen')}
                  </span>
                </div>
                {memberWorkload[0]?.count > 0 && (
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    {t('tasks.workloadBusiest', { name: memberWorkload[0].member.full_name?.split(' ')[0] || '' })}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  {COLUMNS.slice(0, 2).map((col) => (
                    <div key={col.id} className="rounded-md bg-secondary/40 px-2 py-1.5 text-center">
                      <p className="text-sm font-semibold font-mono">{byColumn[col.id].length}</p>
                      <p className="text-[9px] text-muted-foreground truncate">{col.mobileLabel}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
