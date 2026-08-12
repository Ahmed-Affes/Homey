import type { Task, TaskAssignee, TaskStatus } from '@/types/database'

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
