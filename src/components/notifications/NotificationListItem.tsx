'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { formatNotificationText } from '@/lib/notifications/types'
import { notificationVisual, timeAgoShort, TONE_CLASSES } from '@/lib/notifications/notificationUi'
import type { Notification } from '@/types/database'
import type { Locale } from '@/lib/i18n'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'

function notificationCategory(type: string): string {
  if (type.startsWith('task.')) return 'tasks'
  if (type.startsWith('event.')) return 'calendar'
  if (type.startsWith('list.')) return 'lists'
  if (type.startsWith('meal.')) return 'meals'
  if (type.startsWith('member.') || type === 'household.created') return 'family'
  if (type === 'message.new') return 'chat'
  if (type.startsWith('points.') || type.startsWith('rewards.')) return 'rewards'
  return 'general'
}

export function NotificationListItem({
  notification: n,
  locale,
  onNavigate,
  compact,
  showChevron,
}: {
  notification: Notification
  locale: Locale
  onNavigate?: () => void
  compact?: boolean
  showChevron?: boolean
}) {
  const { t } = useTranslation()
  const meta = (n.metadata as Record<string, string | number>) || {}
  const { title, body } = formatNotificationText(locale, n.type || '', meta, n.title, n.body)
  const { icon: Icon, tone } = notificationVisual(n.type || '')
  const colors = TONE_CLASSES[tone] ?? TONE_CLASSES.slate
  const category = notificationCategory(n.type || '')
  const categoryKey = `notifications.categories.${category}` as const
  const categoryLabel = t(categoryKey)

  return (
    <Link
      href={n.link || '/dashboard'}
      onClick={onNavigate}
      className={cn(
        'group relative flex items-start gap-3 transition-colors hover:bg-secondary/50',
        compact ? 'px-3.5 py-3' : 'px-4 py-4',
        !n.is_read && 'bg-indigo-500/[0.05] hover:bg-indigo-500/[0.08]'
      )}
    >
      {!n.is_read && (
        <span className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full bg-indigo-500" aria-hidden />
      )}
      <div
        className={cn(
          'relative shrink-0 flex items-center justify-center rounded-xl ring-1 shadow-sm',
          compact ? 'h-9 w-9' : 'h-11 w-11',
          colors.bg,
          colors.ring
        )}
      >
        <Icon className={cn(compact ? 'h-4 w-4' : 'h-5 w-5', colors.text)} />
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            {categoryLabel}
          </span>
          {!n.is_read && (
            <span className="text-[9px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {t('notifications.newSection')}
            </span>
          )}
        </div>
        <p className={cn('text-sm leading-snug text-foreground', !n.is_read && 'font-medium')}>{title}</p>
        {body && !compact && (
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{body}</p>
        )}
        <p className="text-[11px] text-muted-foreground/80 mt-1.5">{timeAgoShort(n.created_at, locale)}</p>
      </div>
      {showChevron && (
        <ChevronRight className="h-4 w-4 text-muted-foreground/40 shrink-0 mt-2 opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
    </Link>
  )
}
