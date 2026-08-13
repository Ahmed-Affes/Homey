'use client'

import {
  Award,
  Clock,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Play,
  CalendarDays,
  Users,
  Circle,
  UserPen,
  Paperclip,
  Edit2,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getRoleLabelI18n } from '@/lib/roles'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { Task, Profile, UserRole } from '@/types/database'
import { useMemo } from 'react'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  getAssigneeRecord,
  creatorName,
  deriveTaskStatus,
  assigneeProgress,
  publisherSummary,
  isPublisherPartialComplete,
  isPublisherFullyRewarded,
  canReviewTask,
} from '@/lib/tasks/taskHelpers'

type ColumnId = 'pending' | 'in_progress' | 'completed' | 'approved'

type StatusStep = { id: ColumnId; label: string; short: string; icon: typeof Circle }

function buildStatusSteps(t: (key: string) => string): StatusStep[] {
  return [
    { id: 'pending', label: t('tasks.statusTodo'), short: t('tasks.colTodo'), icon: Circle },
    { id: 'in_progress', label: t('tasks.statusInProgress'), short: t('tasks.colActive'), icon: Play },
    { id: 'completed', label: t('tasks.statusReview'), short: t('tasks.colReviewShort'), icon: ShieldCheck },
    { id: 'approved', label: t('tasks.statusDone'), short: t('tasks.colDoneShort'), icon: CheckCircle2 },
  ]
}

function buildPriorityConfig(t: (key: string) => string) {
  return {
    high: { label: t('tasks.priorityHigh'), className: 'bg-rose-500/10 text-rose-600 border-rose-500/20' },
    medium: { label: t('tasks.priorityMedium'), className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
    low: { label: t('tasks.priorityLow'), className: 'bg-secondary text-muted-foreground border-border' },
  }
}

const ASSIGNEE_STATUS_LABEL: Record<string, string> = {
  pending: 'tasks.assigneePending',
  in_progress: 'tasks.assigneeActive',
  completed: 'tasks.assigneeReview',
  approved: 'tasks.assigneeDone',
  skipped: 'tasks.assigneeSkipped',
}

interface TaskDetailDialogProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  currentUserId?: string
  currentUserRole?: UserRole | string | null
  canEdit?: boolean
  canDelete?: boolean
  onStartTask: (task: Task) => void
  onCompleteRequest: (task: Task) => void
  onApproveAssignee: (task: Task, assigneeUserId: string) => void
  onEdit?: (task: Task) => void
  onDelete?: (task: Task) => void
  approving?: boolean
}

function getStepIndex(status: string): number {
  if (status === 'approved') return 3
  if (status === 'completed') return 2
  if (status === 'in_progress') return 1
  return 0
}

export function TaskDetailDialog({
  task,
  open,
  onOpenChange,
  members,
  currentUserId,
  currentUserRole,
  onStartTask,
  onCompleteRequest,
  onApproveAssignee,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
  approving,
}: TaskDetailDialogProps) {
  const { t } = useTranslation()
  const STATUS_STEPS = useMemo(() => buildStatusSteps(t), [t])
  const PRIORITY_CONFIG = useMemo(() => buildPriorityConfig(t), [t])

  if (!task) return null

  const derivedStatus = deriveTaskStatus(task.assignees)
  const progress = assigneeProgress(task.assignees)
  const currentStep = getStepIndex(derivedStatus)
  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium
  const isOverdue =
    task.due_date &&
    new Date(task.due_date) < new Date() &&
    derivedStatus !== 'approved' &&
    derivedStatus !== 'completed'

  const myAssignee = getAssigneeRecord(task, currentUserId)
  const canReview = canReviewTask(task, currentUserId, currentUserRole)
  const publisher = creatorName(task, members)
  const pubSummary = publisherSummary(task)
  const publisherPartial = isPublisherPartialComplete(task, currentUserId, currentUserRole)
  const publisherDone = isPublisherFullyRewarded(task, currentUserId, currentUserRole)
  const assigneeCount = task.assignees?.length ?? 0
  const isWide = assigneeCount > 1

  const statusBanner = canReview && publisherDone ? (
    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5">
      <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0" /> {t('tasks.allMembersRewarded')}
      </p>
    </div>
  ) : canReview && publisherPartial ? (
    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 space-y-0.5">
      <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        {t('tasks.publisherRewarded', { done: pubSummary.approved, total: pubSummary.total })}
      </p>
      {pubSummary.stillWorking > 0 && (
        <p className="text-xs text-muted-foreground pl-6">{t('tasks.publisherStillWorking', { n: pubSummary.stillWorking })}</p>
      )}
    </div>
  ) : myAssignee?.status === 'completed' ? (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400">
      <Clock className="h-4 w-4 shrink-0" />
      <span className="text-sm font-medium">{t('tasks.waitingPublisher')}</span>
    </div>
  ) : myAssignee?.status === 'approved' ? (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span className="text-sm font-medium">{t('tasks.completedAwarded')}</span>
    </div>
  ) : null

  const primaryAction = myAssignee?.status === 'pending' ? (
    <Button className="teal-btn-primary rounded-lg gap-2 h-10 px-5" onClick={() => onStartTask(task)}>
      <Play className="h-4 w-4" /> {t('tasks.startChore')}
    </Button>
  ) : myAssignee?.status === 'in_progress' ? (
    <Button className="teal-btn-primary rounded-lg h-10 px-5" onClick={() => onCompleteRequest(task)}>
      {t('tasks.markAsComplete')}
    </Button>
  ) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'p-0 gap-0 overflow-hidden flex flex-col max-w-none h-auto max-h-[90dvh]',
          isWide
            ? 'w-[min(calc(100vw-2rem),56rem)] sm:max-w-[min(calc(100vw-2rem),56rem)]'
            : 'w-[min(calc(100vw-2rem),40rem)] sm:max-w-[min(calc(100vw-2rem),40rem)]',
          '[&_[data-slot=dialog-close]]:top-4 [&_[data-slot=dialog-close]]:right-4 [&_[data-slot=dialog-close]]:z-10'
        )}
        showCloseButton
      >
        {/* Header */}
        <div className="shrink-0 px-5 sm:px-6 pt-5 pb-4 border-b border-border/60">
          <div className="flex items-start gap-4 pr-10">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="text-[10px] font-medium border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                  Task
                </Badge>
                <Badge className={cn('text-[10px] border capitalize', priority.className)}>{priority.label}</Badge>
              </div>
              <h2 className="text-xl font-semibold leading-snug">{task.title}</h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {publisher && (
                  <span className="flex items-center gap-1">
                    <UserPen className="h-3 w-3" />
                    {t('tasks.publishedBy', { name: publisher })}
                  </span>
                )}
                <span>{STATUS_STEPS[currentStep]?.label}</span>
              </div>
            </div>
            <div className="shrink-0 flex flex-col items-center justify-center w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <Award className="h-3.5 w-3.5 text-amber-500 mb-0.5" />
              <span className="text-sm font-bold font-mono text-amber-600 dark:text-amber-400 leading-none">{task.points}</span>
            </div>
          </div>

          <div className="mt-4 flex items-center">
            {STATUS_STEPS.map((step, i) => {
              const StepIcon = step.icon
              const isActive = i === currentStep
              const isDone = i < currentStep
              return (
                <div key={step.id} className="flex items-center flex-1 min-w-0 last:flex-none">
                  <div className="flex flex-col items-center gap-1 min-w-0">
                    <div
                      className={cn(
                        'h-7 w-7 rounded-full flex items-center justify-center border-2 transition-colors',
                        isDone && 'bg-indigo-500 border-indigo-500 text-white',
                        isActive && !isDone && 'border-indigo-500 bg-indigo-500/10 text-indigo-500',
                        !isDone && !isActive && 'border-border bg-secondary/50 text-muted-foreground'
                      )}
                    >
                      <StepIcon className="h-3 w-3" />
                    </div>
                    <span className={cn(
                      'text-[8px] font-medium truncate max-w-[3rem] text-center',
                      isActive ? 'text-indigo-500' : 'text-muted-foreground'
                    )}>
                      {step.short}
                    </span>
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className={cn('h-0.5 flex-1 mx-0.5 mb-4 rounded-full', i < currentStep ? 'bg-indigo-500' : 'bg-border')} />
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Body — single flow, no empty columns */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-3">
          {task.description ? (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
              <div className="studio-panel p-4 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{t('tasks.instructions')}</p>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">{task.description}</p>
              </div>
              <div className="flex gap-2 sm:flex-col sm:min-w-[7.5rem]">
                {task.due_date && (
                  <div className={cn('studio-panel p-3 flex-1 sm:flex-none', isOverdue && 'border-rose-500/30 bg-rose-500/5')}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5 flex items-center gap-1">
                      {isOverdue ? <AlertTriangle className="h-3 w-3 text-rose-500" /> : <CalendarDays className="h-3 w-3" />}
                      {t('tasks.due')}
                    </p>
                    <p className={cn('text-sm font-medium', isOverdue && 'text-rose-600 dark:text-rose-400')}>
                      {new Date(task.due_date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                )}
                <div className="studio-panel p-3 flex-1 sm:flex-none">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5 flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {t('tasks.created')}
                  </p>
                  <p className="text-sm font-medium">
                    {new Date(task.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {task.due_date && (
                <div className={cn('studio-panel p-3 min-w-[7rem]', isOverdue && 'border-rose-500/30 bg-rose-500/5')}>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5 flex items-center gap-1">
                    {isOverdue ? <AlertTriangle className="h-3 w-3 text-rose-500" /> : <CalendarDays className="h-3 w-3" />}
                    {t('tasks.due')}
                  </p>
                  <p className={cn('text-sm font-medium', isOverdue && 'text-rose-600 dark:text-rose-400')}>
                    {new Date(task.due_date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                  </p>
                </div>
              )}
              <div className="studio-panel p-3 min-w-[7rem]">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {t('tasks.created')}
                </p>
                <p className="text-sm font-medium">
                  {new Date(task.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </p>
              </div>
            </div>
          )}

          {assigneeCount > 0 && (
            <div className="studio-panel p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Users className="h-3 w-3" /> {t('tasks.assignedTo')}
                </p>
                {progress.total > 1 && (
                  <Badge variant="secondary" className="text-[9px] h-5">
                    {t('tasks.assigneeProgress', { done: progress.approved, total: progress.total })}
                  </Badge>
                )}
              </div>
              <div className={cn('grid gap-3', isWide ? 'sm:grid-cols-2' : 'grid-cols-1')}>
                {task.assignees!.map((a) => {
                  const m = members.find((mem) => mem.user_id === a.user_id)
                  if (!m) return null
                  const statusKey = ASSIGNEE_STATUS_LABEL[a.status] ?? 'tasks.assigneePending'
                  const proofs = a.proof_items?.length ? a.proof_items : [
                    ...(a.photo_proof_url ? [{ kind: 'photo' as const, content: a.photo_proof_url, created_at: a.completed_at || '' }] : []),
                    ...(a.completion_note ? [{ kind: 'note' as const, content: a.completion_note, created_at: a.completed_at || '' }] : []),
                  ]
                  return (
                    <div key={a.user_id} className="rounded-lg border border-border/50 bg-background/40 p-3 space-y-2">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar userId={m.user_id} name={m.full_name} src={m.avatar_url} className="h-8 w-8" fallbackClassName="bg-indigo-600 text-white text-[10px]" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{m.full_name}</p>
                          <p className="text-[10px] text-muted-foreground">{getRoleLabelI18n(m.role, t)} · {t(statusKey)}</p>
                        </div>
                        {canReview && a.status === 'completed' && (
                          <Button
                            size="sm"
                            className="h-8 text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
                            disabled={approving}
                            onClick={() => onApproveAssignee(task, a.user_id)}
                          >
                            <ShieldCheck className="h-3 w-3 mr-1" />
                            {t('tasks.approveButton', { n: task.points })}
                          </Button>
                        )}
                      </div>
                      {proofs.map((proof, idx) => (
                        <div key={`${proof.kind}-${idx}`} className="rounded-lg border border-border/50 bg-secondary/30 p-2">
                          {proof.kind === 'photo' ? (
                            <a href={proof.content} target="_blank" rel="noopener noreferrer" className="block">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={proof.content} alt="" className="rounded-md max-h-32 w-full object-cover" />
                            </a>
                          ) : proof.kind === 'file' ? (
                            <a href={proof.content} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-500 hover:underline flex items-center gap-1.5">
                              <Paperclip className="h-3.5 w-3.5" />
                              {'file_name' in proof && proof.file_name ? proof.file_name : t('tasks.proofFileLink')}
                            </a>
                          ) : proof.kind === 'audio' ? (
                            <div className="space-y-1">
                              <audio controls src={proof.content} className="w-full h-9" />
                              {'file_name' in proof && proof.file_name && (
                                <p className="text-[10px] text-muted-foreground truncate">{proof.file_name}</p>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground whitespace-pre-wrap">{proof.content}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {!myAssignee && canReview && derivedStatus === 'completed' && (
            <p className="text-xs text-center text-muted-foreground">{t('tasks.reviewAssigneeProof')}</p>
          )}
        </div>

        {/* Footer — compact single row */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-border/60 bg-secondary/20 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 mr-auto">
            {canEdit && onEdit && (
              <Button variant="outline" size="sm" className="rounded-lg gap-1.5 h-9 text-xs" onClick={() => onEdit(task)}>
                <Edit2 className="h-3.5 w-3.5" /> {t('common.edit')}
              </Button>
            )}
            {canDelete && onDelete && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg h-9 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 gap-1.5"
                onClick={() => onDelete(task)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('common.delete')}
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-none sm:justify-end min-w-0">
            {statusBanner}
            {primaryAction}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export { buildStatusSteps as STATUS_STEPS, type ColumnId }
