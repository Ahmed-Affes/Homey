import type { Notification } from '@/types/database'

export type NotificationGroupKey = 'today' | 'yesterday' | 'thisWeek' | 'earlier'

const GROUP_ORDER: NotificationGroupKey[] = ['today', 'yesterday', 'thisWeek', 'earlier']

function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function getNotificationGroupKey(iso: string): NotificationGroupKey {
  const d = new Date(iso)
  const now = new Date()
  const today = startOfDay(now)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 7)

  if (d >= today) return 'today'
  if (d >= yesterday) return 'yesterday'
  if (d >= weekAgo) return 'thisWeek'
  return 'earlier'
}

export function groupNotificationsByDate(notifications: Notification[]) {
  const groups: Record<NotificationGroupKey, Notification[]> = {
    today: [],
    yesterday: [],
    thisWeek: [],
    earlier: [],
  }
  for (const n of notifications) {
    groups[getNotificationGroupKey(n.created_at)].push(n)
  }
  return GROUP_ORDER
    .map((key) => ({ key, items: groups[key] }))
    .filter((g) => g.items.length > 0)
}

export function splitUnreadFirst(notifications: Notification[]) {
  const unread = notifications.filter((n) => !n.is_read)
  const read = notifications.filter((n) => n.is_read)
  return { unread, read }
}
