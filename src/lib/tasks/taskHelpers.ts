import type { Task, TaskAssignee, TaskCompletionMode, TaskStatus } from '@/types/database'

export type AssigneeStatus = 'pending' | 'in_progress' | 'completed' | 'approved' | 'skipped'

/** Derive kanban column from per-assignee statuses and completion mode. */
export function deriveTaskStatus(
  assignees: TaskAssignee[] | undefined,
  mode: TaskCompletionMode = 'all'
): TaskStatus {
  if (!assignees?.length) return 'pending'

  const statuses = assignees.map((a) => a.status)

  if (mode === 'any') {
    if (statuses.some((s) => s === 'approved')) return 'approved'
    if (statuses.some((s) => s === 'completed')) return 'completed'
    if (statuses.some((s) => s === 'in_progress')) return 'in_progress'
    return 'pending'
  }

  // Everyone must complete their own assignment
  if (statuses.every((s) => s === 'approved' || s === 'skipped')) return 'approved'
  if (statuses.some((s) => s === 'completed')) return 'completed'
  if (statuses.some((s) => s === 'in_progress')) return 'in_progress'
  if (statuses.some((s) => s === 'approved')) return 'in_progress'
  return 'pending'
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
  return deriveTaskStatus(task.assignees, task.completion_mode ?? 'all') === 'approved'
}

export function creatorName(task: Task, members: { user_id: string; full_name: string | null }[]) {
  if (!task.created_by) return null
  return members.find((m) => m.user_id === task.created_by)?.full_name ?? null
}
