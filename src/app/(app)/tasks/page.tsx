'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { CheckSquare, Plus, Award, Check } from 'lucide-react'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { EmptyState } from '@/components/design/EmptyState'
import { TaskKanbanView } from '@/components/tasks/TaskKanbanView'
import { TaskDetailDialog } from '@/components/tasks/TaskDetailDialog'
import { TaskRewardDialog, type TaskRewardAward } from '@/components/tasks/TaskRewardDialog'
import { Task } from '@/types/database'
import { emitNotification } from '@/lib/notifications/client'
import { useTranslation } from '@/components/providers/I18nProvider'

function taskStatusLabel(status: string, t: (key: string) => string): string {
  const map: Record<string, string> = {
    pending: t('tasks.statusTodo'),
    in_progress: t('tasks.statusInProgress'),
    completed: t('tasks.statusReview'),
    approved: t('tasks.statusDone'),
  }
  return map[status] ?? status.replace('_', ' ')
}

export default function TasksPage() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [rewardTask, setRewardTask] = useState<Task | null>(null)
  const [rewardOpen, setRewardOpen] = useState(false)
  const [approving, setApproving] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [points, setPoints] = useState(10)
  const [dueDate, setDueDate] = useState('')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  useEffect(() => {
    if (!currentHousehold) { setLoading(false); return }
    fetchTasks()
  }, [currentHousehold])

  async function fetchTasks() {
    try {
      const { data } = await supabase
        .from('tasks')
        .select('*, assignees:task_assignees(*)')
        .eq('household_id', currentHousehold!.id)
        .order('created_at', { ascending: false })
      if (data) setTasks(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const toggleAssignee = (userId: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setPriority('medium')
    setPoints(10)
    setDueDate('')
    setSelectedAssignees([])
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !currentHousehold || !userProfile) return
    if (selectedAssignees.length === 0) {
      toast.error(t('tasks.assigneeRequired'))
      return
    }
    setSubmitting(true)
    try {
      const { data: task, error: taskErr } = await supabase
        .from('tasks')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          description: description.trim() || null,
          priority,
          points: Number(points) || 0,
          due_date: dueDate ? new Date(dueDate).toISOString() : null,
          created_by: userProfile.user_id,
          status: 'pending',
        })
        .select()
        .single()
      if (taskErr) throw taskErr
      await supabase.from('task_assignees').insert(
        selectedAssignees.map((uId) => ({ task_id: task.id, user_id: uId }))
      )
      toast.success(t('tasks.added'))
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'task.created',
        metadata: { title: task.title },
        targetUserIds: selectedAssignees,
      })
      resetForm()
      setIsCreateOpen(false)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedCreate'))
    } finally {
      setSubmitting(false)
    }
  }

  const finalizeApproval = async (taskObj: Task, awards: TaskRewardAward[]) => {
    setApproving(true)
    try {
      const { error } = await supabase.from('tasks').update({ status: 'approved' }).eq('id', taskObj.id)
      if (error) throw error

      void emitNotification({
        householdId: currentHousehold!.id,
        type: 'task.approved',
        metadata: { title: taskObj.title },
      })

      const withPoints = awards.filter((a) => a.points > 0)
      if (withPoints.length > 0) {
        await supabase.from('points_transactions').insert(
          withPoints.map((a) => ({
            user_id: a.userId,
            points: a.points,
            reason: `Completed task: ${taskObj.title}`,
          }))
        )
        for (const a of withPoints) {
          void emitNotification({
            householdId: currentHousehold!.id,
            type: 'points.earned',
            metadata: { title: taskObj.title, points: a.points },
            targetUserIds: [a.userId],
          })
        }
        const total = withPoints.reduce((s, a) => s + a.points, 0)
        toast.success(t('tasks.approvedPtsSplit', { pts: total, count: withPoints.length }))
      } else {
        toast.success(t('tasks.approved'))
      }

      setRewardOpen(false)
      setRewardTask(null)
      setIsDetailOpen(false)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    } finally {
      setApproving(false)
    }
  }

  const handleApproveRequest = (taskObj: Task) => {
    const count = taskObj.assignees?.length ?? 0
    if (count > 1) {
      setRewardTask(taskObj)
      setRewardOpen(true)
      return
    }
    const userId = taskObj.assignees?.[0]?.user_id
    if (!userId) {
      toast.error(t('tasks.assigneeRequired'))
      return
    }
    void finalizeApproval(taskObj, [{ userId, points: taskObj.points }])
  }

  const handleUpdateStatus = async (taskObj: Task, newStatus: string) => {
    if (newStatus === 'approved') {
      handleApproveRequest(taskObj)
      return
    }

    try {
      const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', taskObj.id)
      if (error) throw error

      if (newStatus === 'completed') {
        void emitNotification({
          householdId: currentHousehold!.id,
          type: 'task.completed',
          metadata: { title: taskObj.title },
        })
        toast.success(t('tasks.movedTo', { status: taskStatusLabel(newStatus, t) }))
      } else if (newStatus === 'in_progress') {
        void emitNotification({
          householdId: currentHousehold!.id,
          type: 'task.started',
          metadata: { title: taskObj.title },
        })
        toast.success(t('tasks.movedTo', { status: taskStatusLabel(newStatus, t) }))
      } else {
        toast.success(t('tasks.movedTo', { status: taskStatusLabel(newStatus, t) }))
      }
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    }
  }

  if (!currentHousehold && !loading) {
    return (
      <PageTransition>
        <EmptyState icon={CheckSquare} title={t('common.noHousehold')} description={t('empty.noHouseholdTasks')} actionLabel={t('common.goToDashboard')} actionHref="/dashboard" />
      </PageTransition>
    )
  }

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        badge={t('tasks.badge')}
        title={t('tasks.title')}
        description={t('tasks.description')}
        actions={
          <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) resetForm() }}>
            <DialogTrigger className="teal-btn-primary h-9 px-4 text-sm rounded-lg gap-2 inline-flex items-center">
              <Plus className="h-4 w-4" /> {t('tasks.addChore')}
            </DialogTrigger>
            <DialogContent className="rounded-xl max-w-md">
              <DialogHeader>
                <DialogTitle>{t('tasks.newChore')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateTask} className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('tasks.titleLabel')}</Label>
                  <Input required placeholder={t('tasks.titlePlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('tasks.descriptionLabel')}</Label>
                  <Textarea placeholder={t('tasks.descriptionPlaceholder')} value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[72px]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">{t('tasks.priority')}</Label>
                    <Select value={priority} onValueChange={(v) => setPriority(v as 'low' | 'medium' | 'high')}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">{t('tasks.priorityLow')}</SelectItem>
                        <SelectItem value="medium">{t('tasks.priorityMedium')}</SelectItem>
                        <SelectItem value="high">{t('tasks.priorityHigh')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">{t('tasks.points')}</Label>
                    <div className="relative">
                      <Award className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
                      <Input type="number" min={0} value={points} onChange={(e) => setPoints(Number(e.target.value))} className="pl-9" />
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('tasks.dueDate')}</Label>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                {members.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">{t('tasks.assignToRequired')}</Label>
                    <div className="grid grid-cols-2 gap-2 max-h-28 overflow-y-auto p-1.5 rounded-lg bg-secondary/40 border border-border">
                      {members.map((m) => {
                        const selected = selectedAssignees.includes(m.user_id)
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleAssignee(m.user_id)}
                            className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs border transition-all ${selected ? 'bg-indigo-500/10 border-indigo-500/40' : 'border-transparent hover:bg-secondary'}`}
                          >
                            <UserAvatar
                              userId={m.user_id}
                              name={m.full_name}
                              src={m.avatar_url}
                              className="h-6 w-6"
                              fallbackClassName="bg-indigo-600 text-white text-[9px]"
                            />
                            <span className="truncate">{m.full_name}</span>
                            {selected && <Check className="h-3 w-3 text-indigo-500 ml-auto" />}
                          </button>
                        )
                      })}
                    </div>
                    {selectedAssignees.length === 0 && (
                      <p className="text-[10px] text-rose-500">{t('tasks.assigneeRequired')}</p>
                    )}
                  </div>
                )}
                <Button type="submit" disabled={submitting || selectedAssignees.length === 0} className="w-full teal-btn-primary h-10 rounded-lg">
                  {submitting ? t('common.saving') : t('tasks.addToBoard')}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {!loading && tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={t('tasks.boardEmpty')}
          description={t('tasks.boardEmptyDesc')}
          actionLabel={t('tasks.addChore')}
          onAction={() => setIsCreateOpen(true)}
        />
      ) : (
        <TaskKanbanView
          tasks={tasks}
          members={members}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onStatusChange={handleUpdateStatus}
          onApproveRequest={handleApproveRequest}
          onTaskClick={(task) => { setSelectedTask(task); setIsDetailOpen(true) }}
          loading={loading}
        />
      )}

      <TaskDetailDialog
        task={selectedTask}
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        members={members}
        onStatusChange={handleUpdateStatus}
        onApproveRequest={handleApproveRequest}
      />

      <TaskRewardDialog
        task={rewardTask}
        members={members}
        open={rewardOpen}
        onOpenChange={setRewardOpen}
        onConfirm={(awards) => rewardTask && void finalizeApproval(rewardTask, awards)}
        submitting={approving}
      />
    </PageTransition>
  )
}
