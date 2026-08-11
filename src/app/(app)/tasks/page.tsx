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
import { TaskCompleteDialog, type TaskCompletionPayload } from '@/components/tasks/TaskCompleteDialog'
import { Task, TaskProofType } from '@/types/database'
import { emitNotification } from '@/lib/notifications/client'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  deriveTaskStatus,
  getAssigneeRecord,
  isTaskCreator,
  assigneesAwaitingApproval,
} from '@/lib/tasks/taskHelpers'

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
  const [completeTask, setCompleteTask] = useState<Task | null>(null)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [approving, setApproving] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [points, setPoints] = useState(10)
  const [dueDate, setDueDate] = useState('')
  const [proofType, setProofType] = useState<TaskProofType>('photo')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  const userId = userProfile?.user_id

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }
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

  async function syncTaskStatus(taskId: string, assignees: Task['assignees']) {
    const status = deriveTaskStatus(assignees)
    await supabase.from('tasks').update({ status }).eq('id', taskId)
  }

  async function uploadProofFile(file: File, taskId: string, assigneeId: string) {
    const ext = file.name.split('.').pop() || 'jpg'
    const path = `${taskId}/${assigneeId}-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('task-proofs').upload(path, file, { upsert: true })
    if (error) throw error
    const { data } = supabase.storage.from('task-proofs').getPublicUrl(path)
    return data.publicUrl
  }

  const toggleAssignee = (uid: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    )
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setPriority('medium')
    setPoints(10)
    setDueDate('')
    setProofType('photo')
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
          proof_type: proofType,
          status: 'pending',
        })
        .select()
        .single()
      if (taskErr) throw taskErr
      await supabase.from('task_assignees').insert(
        selectedAssignees.map((uId) => ({ task_id: task.id, user_id: uId, status: 'pending' }))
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

  const handleStartTask = async (taskObj: Task) => {
    if (!userId) return
    const mine = getAssigneeRecord(taskObj, userId)
    if (!mine || mine.status !== 'pending') {
      toast.error(t('tasks.notAssignee'))
      return
    }
    try {
      await supabase
        .from('task_assignees')
        .update({ status: 'in_progress' })
        .eq('task_id', taskObj.id)
        .eq('user_id', userId)

      const nextAssignees = (taskObj.assignees ?? []).map((a) =>
        a.user_id === userId ? { ...a, status: 'in_progress' as const } : a
      )
      await syncTaskStatus(taskObj.id, nextAssignees)

      void emitNotification({
        householdId: currentHousehold!.id,
        type: 'task.started',
        metadata: { title: taskObj.title },
        targetUserIds: taskObj.created_by ? [taskObj.created_by] : undefined,
      })
      toast.success(t('tasks.started'))
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    }
  }

  const handleCompleteSubmit = async (payload: TaskCompletionPayload) => {
    if (!completeTask || !userId) return
    const mine = getAssigneeRecord(completeTask, userId)
    if (!mine || mine.status !== 'in_progress') {
      toast.error(t('tasks.notAssignee'))
      return
    }

    setSubmitting(true)
    try {
      let photoProofUrl = payload.photoProofUrl ?? null
      if (payload.file) {
        photoProofUrl = await uploadProofFile(payload.file, completeTask.id, userId)
      }

      await supabase
        .from('task_assignees')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          photo_proof_url: photoProofUrl,
          completion_note: payload.completionNote ?? null,
        })
        .eq('task_id', completeTask.id)
        .eq('user_id', userId)

      const nextAssignees = (completeTask.assignees ?? []).map((a) =>
        a.user_id === userId
          ? {
              ...a,
              status: 'completed' as const,
              completed_at: new Date().toISOString(),
              photo_proof_url: photoProofUrl,
              completion_note: payload.completionNote ?? null,
            }
          : a
      )
      await syncTaskStatus(completeTask.id, nextAssignees)

      void emitNotification({
        householdId: currentHousehold!.id,
        type: 'task.completed',
        metadata: { title: completeTask.title },
        targetUserIds: completeTask.created_by ? [completeTask.created_by] : undefined,
      })

      toast.success(t('tasks.submittedForApproval'))
      setCompleteOpen(false)
      setCompleteTask(null)
      setIsDetailOpen(false)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    } finally {
      setSubmitting(false)
    }
  }

  const approveAssignee = async (taskObj: Task, assigneeUserId: string) => {
    if (!isTaskCreator(taskObj, userId)) {
      toast.error(t('tasks.creatorOnlyApprove'))
      return
    }
    const assignee = taskObj.assignees?.find((a) => a.user_id === assigneeUserId)
    if (!assignee || assignee.status !== 'completed') {
      toast.error(t('tasks.noCompletionToApprove'))
      return
    }

    setApproving(true)
    try {
      await supabase
        .from('task_assignees')
        .update({ status: 'approved' })
        .eq('task_id', taskObj.id)
        .eq('user_id', assigneeUserId)

      const nextAssignees = (taskObj.assignees ?? []).map((a) =>
        a.user_id === assigneeUserId ? { ...a, status: 'approved' as const } : a
      )
      await syncTaskStatus(taskObj.id, nextAssignees)

      if (taskObj.points > 0) {
        await supabase.from('points_transactions').insert({
          user_id: assigneeUserId,
          points: taskObj.points,
          reason: `Completed task: ${taskObj.title}`,
        })
        void emitNotification({
          householdId: currentHousehold!.id,
          type: 'points.earned',
          metadata: { title: taskObj.title, points: taskObj.points },
          targetUserIds: [assigneeUserId],
        })
        toast.success(t('tasks.approvedPts', { pts: taskObj.points }))
      } else {
        toast.success(t('tasks.approved'))
      }

      void emitNotification({
        householdId: currentHousehold!.id,
        type: 'task.approved',
        metadata: { title: taskObj.title },
        targetUserIds: [assigneeUserId],
      })

      setIsDetailOpen(false)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    } finally {
      setApproving(false)
    }
  }

  const handleApproveRequest = (taskObj: Task) => {
    const awaiting = assigneesAwaitingApproval(taskObj)
    if (awaiting.length === 1) {
      void approveAssignee(taskObj, awaiting[0].user_id)
      return
    }
    setSelectedTask(taskObj)
    setIsDetailOpen(true)
  }

  const handleCompleteRequest = (taskObj: Task) => {
    setCompleteTask(taskObj)
    setCompleteOpen(true)
  }

  if (!currentHousehold && !loading) {
    return (
      <PageTransition>
        <EmptyState
          icon={CheckSquare}
          title={t('common.noHousehold')}
          description={t('empty.noHouseholdTasks')}
          actionLabel={t('common.goToDashboard')}
          actionHref="/dashboard"
        />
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
                  <Label className="text-xs font-medium">{t('tasks.proofType')}</Label>
                  <Select value={proofType} onValueChange={(v) => setProofType(v as TaskProofType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="photo">{t('tasks.proofTypePhoto')}</SelectItem>
                      <SelectItem value="text">{t('tasks.proofTypeText')}</SelectItem>
                      <SelectItem value="none">{t('tasks.proofTypeNone')}</SelectItem>
                    </SelectContent>
                  </Select>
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
                            <UserAvatar userId={m.user_id} name={m.full_name} src={m.avatar_url} className="h-6 w-6" fallbackClassName="bg-indigo-600 text-white text-[9px]" />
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
        <EmptyState icon={CheckSquare} title={t('tasks.boardEmpty')} description={t('tasks.boardEmptyDesc')} actionLabel={t('tasks.addChore')} onAction={() => setIsCreateOpen(true)} />
      ) : (
        <TaskKanbanView
          tasks={tasks}
          members={members}
          currentUserId={userId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onStartTask={handleStartTask}
          onCompleteRequest={handleCompleteRequest}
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
        currentUserId={userId}
        onStartTask={handleStartTask}
        onCompleteRequest={handleCompleteRequest}
        onApproveAssignee={approveAssignee}
        approving={approving}
      />

      <TaskCompleteDialog
        task={completeTask}
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        onSubmit={(payload) => void handleCompleteSubmit(payload)}
        submitting={submitting}
      />
    </PageTransition>
  )
}
