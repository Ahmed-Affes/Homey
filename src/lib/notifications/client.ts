import type { NotificationMetadata, NotificationType } from './types'

export async function emitNotification(input: {
  householdId: string
  type: NotificationType
  metadata?: NotificationMetadata
  link?: string
  targetUserIds?: string[]
  excludeUserIds?: string[]
  actorName?: string
}) {
  try {
    await fetch('/api/notifications/emit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    // Non-blocking — activity should not fail if notifications fail
  }
}
