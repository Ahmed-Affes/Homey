import type { Locale } from '@/lib/i18n'
import { translateNotificationType } from '@/lib/i18n'

export type NotificationType =
  | 'task.created'
  | 'task.started'
  | 'task.completed'
  | 'task.approved'
  | 'event.created'
  | 'event.updated'
  | 'event.deleted'
  | 'list.created'
  | 'list.item_added'
  | 'list.item_checked'
  | 'list.item_unchecked'
  | 'list.item_removed'
  | 'member.joined'
  | 'member.removed'
  | 'member.promoted'
  | 'household.created'
  | 'message.new'
  | 'points.earned'
  | 'meal.planned'
  | 'meal.chef_assigned'
  | 'meal.wish_added'
  | 'list.shopping_started'
  | 'list.shopping_stopped'
  | 'list.item_claimed'
  | 'list.item_unclaimed'
  | 'task.overdue'
  | 'rewards.announced'
  | 'memory.added'

export interface NotificationMetadata {
  actor?: string
  title?: string
  item?: string
  list?: string
  points?: number
  taskId?: string
  eventId?: string
  memoryId?: string
  listId?: string
  mealDate?: string
  mealType?: string
  dmUserId?: string
  [key: string]: string | number | undefined
}

export function formatNotificationText(
  locale: Locale,
  type: NotificationType | string,
  metadata?: NotificationMetadata | null,
  fallbackTitle?: string | null,
  fallbackBody?: string | null
): { title: string; body: string } {
  const text = translateNotificationType(
    locale,
    type,
    metadata as Record<string, string | number>
  )
  if (text !== type) {
    return { title: text, body: fallbackBody || '' }
  }
  return {
    title: fallbackTitle || type,
    body: fallbackBody || '',
  }
}

export const NOTIFICATION_LINKS: Partial<Record<NotificationType, string>> = {
  'task.created': '/tasks',
  'task.started': '/tasks',
  'task.completed': '/tasks',
  'task.approved': '/tasks',
  'event.created': '/calendar',
  'event.updated': '/calendar',
  'event.deleted': '/calendar',
  'list.created': '/lists',
  'list.item_added': '/lists',
  'list.item_checked': '/lists',
  'list.item_unchecked': '/lists',
  'list.item_removed': '/lists',
  'member.joined': '/family',
  'member.removed': '/family',
  'member.promoted': '/family',
  'household.created': '/dashboard',
  'message.new': '/chat',
  'points.earned': '/dashboard',
  'meal.planned': '/meals',
  'meal.chef_assigned': '/meals',
  'meal.wish_added': '/meals',
  'list.shopping_started': '/lists',
  'list.shopping_stopped': '/lists',
  'list.item_claimed': '/lists',
  'list.item_unclaimed': '/lists',
  'task.overdue': '/tasks',
  'rewards.announced': '/tasks',
  'memory.added': '/memories',
}
