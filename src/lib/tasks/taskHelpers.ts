import type { Task, TaskAssignee, TaskStatus } from '@/types/database'

export type AssigneeStatus = 'pending' | 'in_progress' | 'completed' | 'approved'

export function deriveTaskStatus(assignees: TaskAssignee[] | undefined): TaskStatus {
  if (!assignees?.length) return 'pending'
  if (assignees.every((a) => a.status === 'approved')) return 'approved'
  if (assignees.some((a) => a.status === 'completed')) return 'completed'
  if (assignees.some((a) => a.status === 'in_progress')) return 'in_progress'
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

export function creatorName(task: Task, members: { user_id: string; full_name: string | null }[]) {
  if (!task.created_by) return null
  return members.find((m) => m.user_id === task.created_by)?.full_name ?? null
}
