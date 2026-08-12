'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { formatNotificationText } from '@/lib/notifications/types'
import { notificationVisual, timeAgoShort, TONE_CLASSES } from '@/lib/notifications/notificationUi'
import type { Notification } from '@/types/database'
import type { Locale } from '@/lib/i18n'

export function NotificationListItem({
  notification: n,
  locale,
  onNavigate,
  compact,
}: {
  notification: Notification
  locale: Locale
  onNavigate?: () => void
  compact?: boolean
}) {
  const meta = (n.metadata as Record<string, string | number>) || {}
  const { title } = formatNotificationText(locale, n.type || '', meta, n.title, n.body)
  const { icon: Icon, tone } = notificationVisual(n.type || '')
  const colors = TONE_CLASSES[tone] ?? TONE_CLASSES.slate

  return (
    <Link
      href={n.link || '/dashboard'}
      onClick={onNavigate}
      className={cn(
        'group flex items-start gap-3 transition-colors hover:bg-secondary/60',
        compact ? 'px-3 py-3' : 'px-4 py-3.5',
        !n.is_read && 'bg-indigo-500/[0.06]'
      )}
    >
      <div
        className={cn(
          'relative shrink-0 flex h-10 w-10 items-center justify-center rounded-xl ring-1',
          colors.bg,
          colors.ring
        )}
      >
        <Icon className={cn('h-4.5 w-4.5', colors.text)} />
        {!n.is_read && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-2 ring-popover" />
        )}
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className={cn('text-sm leading-snug text-foreground', !n.is_read && 'font-semibold')}>{title}</p>
        <p className="text-[11px] text-muted-foreground mt-1">{timeAgoShort(n.created_at, locale)}</p>
      </div>
    </Link>
  )
}
