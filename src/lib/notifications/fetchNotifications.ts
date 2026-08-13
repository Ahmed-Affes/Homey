import type { Notification } from '@/types/database'

export type NotificationFilter = 'all' | 'unread'

export type NotificationsPageResult = {
  notifications: Notification[]
  unread: number
  hasMore: boolean
  nextCursor: string | null
}

export async function fetchNotificationsPage(opts?: {
  limit?: number
  cursor?: string | null
  filter?: NotificationFilter
}): Promise<NotificationsPageResult | null> {
  const params = new URLSearchParams()
  if (opts?.limit) params.set('limit', String(opts.limit))
  if (opts?.cursor) params.set('cursor', opts.cursor)
  if (opts?.filter === 'unread') params.set('filter', 'unread')

  const qs = params.toString()
  const res = await fetch(`/api/notifications${qs ? `?${qs}` : ''}`)
  if (!res.ok) return null

  const json = await res.json()
  return {
    notifications: (json.notifications ?? []) as Notification[],
    unread: json.unread ?? 0,
    hasMore: json.hasMore ?? false,
    nextCursor: json.nextCursor ?? null,
  }
}
