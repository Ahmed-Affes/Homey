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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import type { Task, Profile } from '@/types/database'

type ColumnId = 'pending' | 'in_progress' | 'completed' | 'approved'

const STATUS_STEPS: { id: ColumnId; label: string; short: string; icon: typeof Circle }[] = [
  { id: 'pending', label: 'To do', short: 'To do', icon: Circle },
  { id: 'in_progress', label: 'In progress', short: 'Active', icon: Play },
  { id: 'completed', label: 'Awaiting approval', short: 'Review', icon: ShieldCheck },
  { id: 'approved', label: 'Done & rewarded', short: 'Done', icon: CheckCircle2 },
]

const PRIORITY_CONFIG = {
  high: { label: 'High', className: 'bg-rose-500/10 text-rose-600 border-rose-500/20' },
  medium: { label: 'Medium', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  low: { label: 'Low', className: 'bg-secondary text-muted-foreground border-border' },
}

interface TaskDetailDialogProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  onStatusChange: (task: Task, status: string) => void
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
  onStatusChange,
}: TaskDetailDialogProps) {
  if (!task) return null

  const currentStep = getStepIndex(task.status)
  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium
  const isOverdue =
    task.due_date &&
    new Date(task.due_date) < new Date() &&
    task.status !== 'approved' &&
    task.status !== 'completed'

  const assigneeProfiles = (task.assignees || [])
    .map((a) => members.find((m) => m.user_id === a.user_id))
    .filter(Boolean) as Profile[]

  const handleAction = (status: string) => {
    onStatusChange(task, status)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 gap-0 max-w-md max-h-[90dvh] overflow-y-auto" showCloseButton>
        <DialogHeader className="px-5 pt-5 pb-4 border-b border-border/60">
          <div className="flex items-start justify-between gap-3 pr-6">
            <div className="min-w-0 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="text-[10px] font-medium border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                  Task
                </Badge>
                <Badge className={cn('text-[10px] border capitalize', priority.className)}>{priority.label}</Badge>
              </div>
              <DialogTitle className="text-xl font-semibold">{task.title}</DialogTitle>
              <DialogDescription>
                {STATUS_STEPS[currentStep]?.label}
              </DialogDescription>
            </div>
            <div className="shrink-0 flex flex-col items-center px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <Award className="h-3.5 w-3.5 text-amber-500 mb-0.5" />
              <span className="text-base font-bold font-mono text-amber-600 dark:text-amber-400">{task.points}</span>
              <span className="text-[8px] text-muted-foreground">pts</span>
            </div>
          </div>

          {/* Status stepper */}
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
                      'text-[8px] sm:text-[9px] font-medium truncate max-w-[3.5rem] text-center',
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
        </DialogHeader>

        <div className="px-5 py-4 space-y-3">
          {task.description && (
            <div className="studio-panel p-3.5">
              <p className="section-label mb-1.5">Instructions</p>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{task.description}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {task.due_date && (
              <div className={cn('studio-panel p-3', isOverdue && 'border-rose-500/30 bg-rose-500/5')}>
                <p className="section-label mb-1 flex items-center gap-1">
                  {isOverdue ? <AlertTriangle className="h-3 w-3 text-rose-500" /> : <CalendarDays className="h-3 w-3" />}
                  Due
                </p>
                <p className={cn('text-sm font-medium', isOverdue && 'text-rose-600 dark:text-rose-400')}>
                  {new Date(task.due_date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                </p>
              </div>
            )}
            <div className="studio-panel p-3">
              <p className="section-label mb-1 flex items-center gap-1"><Clock className="h-3 w-3" /> Created</p>
              <p className="text-sm font-medium">
                {new Date(task.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </p>
            </div>
          </div>

          {assigneeProfiles.length > 0 && (
            <div className="studio-panel p-3.5 space-y-2">
              <p className="section-label flex items-center gap-1.5"><Users className="h-3 w-3" /> Assigned to</p>
              <div className="space-y-1.5">
                {assigneeProfiles.map((m) => (
                  <div key={m.id} className="flex items-center gap-2.5">
                    <Avatar className="h-7 w-7">
                      <AvatarImage src={m.avatar_url || ''} />
                      <AvatarFallback className="bg-indigo-600 text-white text-[10px]">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{m.full_name}</p>
                      <p className="text-[10px] text-muted-foreground capitalize">{m.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="px-5 pb-5 pt-0 border-t-0 bg-transparent">
          {task.status === 'pending' && (
            <Button className="w-full teal-btn-primary rounded-lg gap-2 h-10" onClick={() => handleAction('in_progress')}>
              <Play className="h-4 w-4" /> Start this chore
            </Button>
          )}
          {task.status === 'in_progress' && (
            <Button className="w-full teal-btn-primary rounded-lg h-10" onClick={() => handleAction('completed')}>
              Mark as complete
            </Button>
          )}
          {task.status === 'completed' && (
            <Button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg gap-2 h-10" onClick={() => handleAction('approved')}>
              <ShieldCheck className="h-4 w-4" /> Approve & award {task.points} pts
            </Button>
          )}
          {task.status === 'approved' && (
            <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-sm font-medium">Completed — points awarded</span>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { STATUS_STEPS, type ColumnId }
