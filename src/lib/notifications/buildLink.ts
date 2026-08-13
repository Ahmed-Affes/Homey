import type { NotificationMetadata, NotificationType } from './types'
import { NOTIFICATION_LINKS } from './types'

/** Build a deep link to the specific entity when metadata includes IDs */
export function buildNotificationLink(
  type: NotificationType | string,
  metadata?: NotificationMetadata | null
): string {
  const m = metadata || {}

  if (m.taskId) {
    return `/tasks?task=${encodeURIComponent(String(m.taskId))}`
  }
  if (m.eventId) {
    return `/calendar?event=${encodeURIComponent(String(m.eventId))}`
  }
  if (m.memoryId) {
    return `/memories?memory=${encodeURIComponent(String(m.memoryId))}`
  }
  if (m.listId) {
    return `/lists/${encodeURIComponent(String(m.listId))}`
  }
  if (m.mealDate) {
    const params = new URLSearchParams({ date: String(m.mealDate) })
    if (m.mealType) params.set('meal', String(m.mealType))
    return `/meals?${params.toString()}`
  }
  if (m.dmUserId) {
    return `/chat?dm=${encodeURIComponent(String(m.dmUserId))}`
  }

  return NOTIFICATION_LINKS[type as NotificationType] || '/dashboard'
}
