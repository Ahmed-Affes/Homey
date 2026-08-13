import type { Task, TaskAssignee, TaskStatus, UserRole } from '@/types/database'
import { isParent } from '@/lib/roles'

export type AssigneeStatus = 'pending' | 'in_progress' | 'completed' | 'approved' | 'skipped'

/**
 * Each assignee completes independently. Task moves to Review when anyone submits;
 * Done only when every assignee is approved. Partial progress stays In progress.
 */
export function deriveTaskStatus(assignees: TaskAssignee[] | undefined): TaskStatus {
  if (!assignees?.length) return 'pending'

  const statuses = assignees.map((a) => a.status)

  if (statuses.every((s) => s === 'approved' || s === 'skipped')) return 'approved'
  if (statuses.some((s) => s === 'completed')) return 'completed'
  if (statuses.some((s) => s === 'in_progress')) return 'in_progress'
  if (statuses.some((s) => s === 'approved')) return 'in_progress'
  return 'pending'
}

export function assigneeProgress(assignees: TaskAssignee[] | undefined) {
  const list = assignees ?? []
  return {
    total: list.length,
    approved: list.filter((a) => a.status === 'approved').length,
    awaiting: list.filter((a) => a.status === 'completed').length,
    working: list.filter((a) => a.status === 'in_progress').length,
    pending: list.filter((a) => a.status === 'pending').length,
  }
}

export function getAssigneeRecord(task: Task, userId: string | undefined) {
  if (!userId) return undefined
  return task.assignees?.find((a) => a.user_id === userId)
}

export function isTaskCreator(task: Task, userId: string | undefined) {
  return !!userId && task.created_by === userId
}

/** Parents or the chore publisher can review and approve completions */
export function canReviewTask(
  task: Task,
  userId: string | undefined,
  role: UserRole | string | null | undefined
): boolean {
  return isParent(role) || isTaskCreator(task, userId)
}

export function isTaskAssignee(task: Task, userId: string | undefined) {
  return !!getAssigneeRecord(task, userId)
}

export function assigneesAwaitingApproval(task: Task) {
  return (task.assignees ?? []).filter((a) => a.status === 'completed')
}

export function assigneesStillWorking(task: Task) {
  return (task.assignees ?? []).filter((a) => a.status === 'pending' || a.status === 'in_progress')
}

export function isTaskFullyClosed(task: Task) {
  return deriveTaskStatus(task.assignees) === 'approved'
}

export function creatorName(task: Task, members: { user_id: string; full_name: string | null }[]) {
  if (!task.created_by) return null
  return members.find((m) => m.user_id === task.created_by)?.full_name ?? null
}

export type TaskColumnId = 'pending' | 'in_progress' | 'completed' | 'approved'

function assigneeStatusToColumn(status: AssigneeStatus): TaskColumnId {
  if (status === 'approved' || status === 'skipped') return 'approved'
  if (status === 'completed') return 'completed'
  if (status === 'in_progress') return 'in_progress'
  return 'pending'
}

/** Board column is personal for assignees; reviewers see review / rewarded / waiting states. */
export function getTaskColumnForUser(
  task: Task,
  userId: string | undefined,
  role?: UserRole | string | null | undefined
): TaskColumnId {
  const canReview = canReviewTask(task, userId, role)
  const awaiting = assigneesAwaitingApproval(task).length
  const progress = assigneeProgress(task.assignees)
  const mine = getAssigneeRecord(task, userId)

  if (canReview && awaiting > 0) return 'completed'

  if (mine) return assigneeStatusToColumn(mine.status)

  if (canReview) {
    if (progress.approved === progress.total && progress.total > 0) return 'approved'
    if (progress.approved > 0) return 'approved'
    return 'pending'
  }

  const status = deriveTaskStatus(task.assignees)
  return (status === 'completed' ? 'completed' : status) as TaskColumnId
}

export function isPublisherPartialComplete(
  task: Task,
  userId: string | undefined,
  role?: UserRole | string | null | undefined
) {
  if (!canReviewTask(task, userId, role)) return false
  const p = assigneeProgress(task.assignees)
  return p.approved > 0 && p.approved < p.total
}

export function isPublisherFullyRewarded(
  task: Task,
  userId: string | undefined,
  role?: UserRole | string | null | undefined
) {
  if (!canReviewTask(task, userId, role)) return false
  const p = assigneeProgress(task.assignees)
  return p.total > 0 && p.approved === p.total
}

export function publisherSummary(task: Task) {
  const p = assigneeProgress(task.assignees)
  return {
    ...p,
    remaining: p.total - p.approved,
    stillWorking: p.pending + p.working,
  }
}

export function isTaskOpenForAssignee(task: Task, userId: string | undefined) {
  const mine = getAssigneeRecord(task, userId)
  if (!mine) return deriveTaskStatus(task.assignees) !== 'approved'
  return mine.status !== 'approved' && mine.status !== 'skipped'
}
