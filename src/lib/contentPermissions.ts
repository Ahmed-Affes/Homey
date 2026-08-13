import type { UserRole } from '@/types/database'
import { canDeleteOthersContent, isParent } from '@/lib/roles'

export function canEditContent(
  createdBy: string | null | undefined,
  userId: string | undefined,
  role: UserRole | string | null | undefined
): boolean {
  if (!userId) return false
  if (createdBy && createdBy === userId) return true
  return canDeleteOthersContent(role)
}

export function canDeleteContent(
  createdBy: string | null | undefined,
  userId: string | undefined,
  role: UserRole | string | null | undefined
): boolean {
  return canEditContent(createdBy, userId, role)
}

/** Parents publish chores; adults and kids complete assigned ones */
export function canPublishTask(role: UserRole | string | null | undefined): boolean {
  return isParent(role)
}

/** Parents (or the original publisher) can approve completions */
export function canApproveTask(
  createdBy: string | null | undefined,
  userId: string | undefined,
  role: UserRole | string | null | undefined
): boolean {
  if (!userId) return false
  if (isParent(role)) return true
  return !!createdBy && createdBy === userId
}

export function canEditTaskMetadata(
  createdBy: string | null | undefined,
  userId: string | undefined,
  role: UserRole | string | null | undefined,
  assigneeStatuses: string[]
): boolean {
  if (!canEditContent(createdBy, userId, role)) return false
  const started = assigneeStatuses.some((s) =>
    s === 'in_progress' || s === 'completed' || s === 'approved'
  )
  return !started
}
