import type { Locale } from '@/lib/i18n'
import { translate } from '@/lib/i18n'

export type NotificationType =
  | 'task.created'
  | 'task.completed'
  | 'task.approved'
  | 'event.created'
  | 'list.created'
  | 'list.item_added'
  | 'list.item_checked'
  | 'member.joined'
  | 'message.new'
  | 'points.earned'

export interface NotificationMetadata {
  actor?: string
  title?: string
  item?: string
  list?: string
  points?: number
  [key: string]: string | number | undefined
}

export function formatNotificationText(
  locale: Locale,
  type: NotificationType | string,
  metadata?: NotificationMetadata | null,
  fallbackTitle?: string | null,
  fallbackBody?: string | null
): { title: string; body: string } {
  const key = `notifications.types.${type}`
  const text = translate(locale, key, metadata as Record<string, string | number>)
  if (text !== key) {
    return { title: text, body: '' }
  }
  return {
    title: fallbackTitle || type,
    body: fallbackBody || '',
  }
}

export const NOTIFICATION_LINKS: Partial<Record<NotificationType, string>> = {
  'task.created': '/tasks',
  'task.completed': '/tasks',
  'task.approved': '/tasks',
  'event.created': '/calendar',
  'list.created': '/lists',
  'list.item_added': '/lists',
  'list.item_checked': '/lists',
  'member.joined': '/family',
  'message.new': '/chat',
  'points.earned': '/dashboard',
}
