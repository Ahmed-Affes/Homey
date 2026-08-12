import type { UserRole } from '@/types/database'
import { canDeleteOthersContent } from '@/lib/roles'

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
