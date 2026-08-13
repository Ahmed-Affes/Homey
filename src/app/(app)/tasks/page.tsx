'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TaskCreateForm } from '@/components/tasks/TaskCreateForm'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { CheckSquare, Plus } from 'lucide-react'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { EmptyState } from '@/components/design/EmptyState'
import { TaskKanbanView } from '@/components/tasks/TaskKanbanView'
import { RewardPeriodPanel } from '@/components/rewards/RewardPeriodPanel'
import { TaskDetailDialog } from '@/components/tasks/TaskDetailDialog'
import { TaskCompleteDialog, type TaskCompletionPayload } from '@/components/tasks/TaskCompleteDialog'
import { TaskEditDialog } from '@/components/tasks/TaskEditDialog'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Task, TaskProofType } from '@/types/database'
import { emitNotification } from '@/lib/notifications/client'
import { useTranslation } from '@/components/providers/I18nProvider'
import { canDeleteContent, canEditTaskMetadata, canPublishTask, canApproveTask } from '@/lib/contentPermissions'
import {
  getAssigneeRecord,
  assigneesAwaitingApproval,
  assigneeProgress,
  publisherSummary,
} from '@/lib/tasks/taskHelpers'

export default function TasksPage() {
  const supabase = createClient()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [archivedTasks, setArchivedTasks] = useState<Task[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [completeTask, setCompleteTask] = useState<Task | null>(null)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [approving, setApproving] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [points, setPoints] = useState(10)
  const [dueDate, setDueDate] = useState('')
  const [proofType, setProofType] = useState<TaskProofType>('none')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  const userId = userProfile?.user_id

  const fetchTasks = useCallback(async () => {
    if (!currentHousehold?.id) return
    try {
      void fetch('/api/tasks/process-overdue', { method: 'POST' }).catch(() => {})

      const [{ data }, { data: archived }] = await Promise.all([
        supabase
          .from('tasks')
          .select('*, assignees:task_assignees(*)')
          .eq('household_id', currentHousehold.id)
          .is('archived_at', null)
          .order('created_at', { ascending: false }),
        supabase
          .from('tasks')
          .select('*, assignees:task_assignees(*)')
          .eq('household_id', currentHousehold.id)
          .not('archived_at', 'is', null)
          .order('archived_at', { ascending: false })
          .limit(20),
      ])
      if (data) {
        const rows = data as Task[]
        setTasks(rows)
        setSelectedTask((prev) => (prev ? rows.find((task) => task.id === prev.id) ?? prev : null))
        setCompleteTask((prev) => (prev ? rows.find((task) => task.id === prev.id) ?? prev : null))
      }
      if (archived) setArchivedTasks(archived as Task[])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [currentHousehold?.id, supabase])

  const taskIdParam = searchParams.get('task')

  useEffect(() => {
    if (!taskIdParam || loading) return
    const allTasks = [...tasks, ...archivedTasks]
    const found = allTasks.find((task) => task.id === taskIdParam)
    if (found) {
      setSelectedTask(found)
      setIsDetailOpen(true)
      router.replace('/tasks', { scroll: false })
    }
  }, [taskIdParam, loading, tasks, archivedTasks, router])

  useEffect(() => {
    if (!currentHousehold?.id) {
      setLoading(false)
      return
    }

    void fetchTasks()

    const channel = supabase
      .channel(`tasks_sync_${currentHousehold.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: `household_id=eq.${currentHousehold.id}` },
        () => { void fetchTasks() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'task_assignees' },
        () => { void fetchTasks() }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentHousehold?.id, supabase, fetchTasks])

  async function taskAction(body: Record<string, unknown>) {
    const res = await fetch('/api/tasks/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || t('tasks.failedUpdate'))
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
    setProofType('none')
    setSelectedAssignees([])
  }

  const canEditTask = (task: Task) => {
    const statuses = (task.assignees ?? []).map((a) => a.status)
    return canEditTaskMetadata(task.created_by, userId, userProfile?.role, statuses)
  }

  const canDeleteTask = (task: Task) =>
    canDeleteContent(task.created_by, userId, userProfile?.role)

  const userRole = userProfile?.role
  const canCreateChore = canPublishTask(userRole)

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !currentHousehold || !userProfile) return
    if (!canCreateChore) {
      toast.error(t('tasks.parentOnlyCreate'))
      return
    }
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
        metadata: { title: task.title, taskId: task.id },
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
      await taskAction({ action: 'start', taskId: taskObj.id })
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
    setUploadProgress(10)
    try {
      const form = new FormData()
      form.append('action', 'complete')
      form.append('taskId', completeTask.id)
      form.append('note', payload.note)
      form.append('textProof', payload.textProof)
      payload.photos.forEach((file) => form.append('photos', file))
      payload.files.forEach((file) => form.append('files', file))
      payload.audioFiles.forEach((file) => form.append('audio', file))

      setUploadProgress(40)
      const res = await fetch('/api/tasks/action', { method: 'POST', body: form })
      const json = await res.json()
      setUploadProgress(90)
      if (!res.ok) throw new Error(json.error || t('tasks.failedUpdate'))

      toast.success(t('tasks.submittedForApproval'))
      setCompleteOpen(false)
      setCompleteTask(null)
      setIsDetailOpen(false)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    } finally {
      setSubmitting(false)
      setUploadProgress(0)
    }
  }

  const approveAssignee = async (taskObj: Task, assigneeUserId: string) => {
    if (!canApproveTask(taskObj.created_by, userId, userRole)) {
      toast.error(t('tasks.parentOnlyApprove'))
      return
    }
    const assignee = taskObj.assignees?.find((a) => a.user_id === assigneeUserId)
    if (!assignee || assignee.status !== 'completed') {
      toast.error(t('tasks.noCompletionToApprove'))
      return
    }

    setApproving(true)
    try {
      await taskAction({ action: 'approve', taskId: taskObj.id, assigneeUserId })
      const remaining = (taskObj.assignees ?? []).filter(
        (a) => a.user_id !== assigneeUserId && a.status !== 'approved' && a.status !== 'skipped'
      ).length
      if (taskObj.points > 0) {
        toast.success(
          remaining > 0
            ? t('tasks.approvedPtsRemaining', { pts: taskObj.points, n: remaining })
            : t('tasks.approvedPts', { pts: taskObj.points })
        )
      } else {
        toast.success(remaining > 0 ? t('tasks.approvedRemaining', { n: remaining }) : t('tasks.approved'))
      }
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

  const handleEditTask = (taskObj: Task) => {
    if (!canEditTask(taskObj)) {
      toast.error(t('tasks.cannotEditStarted'))
      return
    }
    setEditTask(taskObj)
    setEditOpen(true)
    setIsDetailOpen(false)
  }

  const handleSaveEdit = async (payload: {
    taskId: string
    title: string
    description: string
    priority: 'low' | 'medium' | 'high'
    points: number
    dueDate: string | null
    proofType: TaskProofType
    assigneeIds: string[]
  }) => {
    setSubmitting(true)
    try {
      const res = await fetch('/api/tasks/manage', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: payload.taskId,
          title: payload.title,
          description: payload.description,
          priority: payload.priority,
          points: payload.points,
          dueDate: payload.dueDate,
          proofType: payload.proofType,
          assigneeIds: payload.assigneeIds,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('tasks.failedUpdate'))
      toast.success(t('tasks.updated'))
      setEditOpen(false)
      setEditTask(null)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedUpdate'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteTask = (taskObj: Task) => {
    if (!canDeleteTask(taskObj)) {
      toast.error(t('tasks.cannotDelete'))
      return
    }
    setDeleteTarget(taskObj)
  }

  const confirmDeleteTask = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/tasks/manage?taskId=${deleteTarget.id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('tasks.failedDelete'))
      toast.success(t('tasks.deleted'))
      setDeleteTarget(null)
      setIsDetailOpen(false)
      setSelectedTask(null)
      fetchTasks()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('tasks.failedDelete'))
    } finally {
      setDeleting(false)
    }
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
          canCreateChore ? (
          <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) resetForm() }}>
            <DialogTrigger className="teal-btn-primary h-9 px-4 text-sm rounded-lg gap-2 inline-flex items-center">
              <Plus className="h-4 w-4" /> {t('tasks.addChore')}
            </DialogTrigger>
            <DialogContent className="rounded-xl max-w-lg sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>{t('tasks.newChore')}</DialogTitle>
              </DialogHeader>
              <TaskCreateForm
                title={title}
                onTitleChange={setTitle}
                description={description}
                onDescriptionChange={setDescription}
                priority={priority}
                onPriorityChange={setPriority}
                points={points}
                onPointsChange={setPoints}
                proofType={proofType}
                onProofTypeChange={setProofType}
                dueDate={dueDate}
                onDueDateChange={setDueDate}
                selectedAssignees={selectedAssignees}
                onToggleAssignee={toggleAssignee}
                members={members}
                submitting={submitting}
                onSubmit={handleCreateTask}
              />
            </DialogContent>
          </Dialog>
          ) : undefined
        }
      />

      <RewardPeriodPanel />

      {!loading && tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={t('tasks.boardEmpty')}
          description={canCreateChore ? t('tasks.boardEmptyDesc') : t('tasks.boardEmptyMemberDesc')}
          actionLabel={canCreateChore ? t('tasks.addChore') : undefined}
          onAction={canCreateChore ? () => setIsCreateOpen(true) : undefined}
        />
      ) : (
        <TaskKanbanView
          tasks={tasks}
          archivedTasks={archivedTasks}
          members={members}
          currentUserId={userId}
          currentUserRole={userRole}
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
        currentUserRole={userRole}
        canEdit={selectedTask ? canEditTask(selectedTask) : false}
        canDelete={selectedTask ? canDeleteTask(selectedTask) : false}
        onStartTask={handleStartTask}
        onCompleteRequest={handleCompleteRequest}
        onApproveAssignee={approveAssignee}
        onEdit={handleEditTask}
        onDelete={handleDeleteTask}
        approving={approving}
      />

      <TaskEditDialog
        task={editTask}
        open={editOpen}
        onOpenChange={setEditOpen}
        members={members}
        onSave={handleSaveEdit}
        saving={submitting}
      />

      <TaskCompleteDialog
        task={completeTask}
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        onSubmit={(payload) => void handleCompleteSubmit(payload)}
        submitting={submitting}
        uploadProgress={uploadProgress}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t('tasks.deleteTitle')}
        description={deleteTarget ? t('tasks.deleteConfirm', { title: deleteTarget.title }) : ''}
        confirmLabel={t('tasks.deleteAction')}
        onConfirm={confirmDeleteTask}
        loading={deleting}
      />
    </PageTransition>
  )
}
