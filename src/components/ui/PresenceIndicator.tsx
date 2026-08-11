'use client'

import { cn } from '@/lib/utils'
import type { PresenceStatus } from '@/lib/hooks/usePresenceInternal'
import { usePresence } from '@/components/providers/PresenceProvider'
import { useTranslation } from '@/components/providers/I18nProvider'

const STATUS_CLASS: Record<PresenceStatus, string> = {
  online: 'bg-emerald-500',
  away: 'bg-amber-500',
  offline: 'bg-muted-foreground/40',
}

function formatLastSeen(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return locale === 'ar' ? 'الآن' : locale === 'fr' ? 'À l\'instant' : 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

export function PresenceDot({
  userId,
  className,
  showOffline = true,
}: {
  userId: string
  className?: string
  showOffline?: boolean
}) {
  const { getStatus } = usePresence()
  const status = getStatus(userId)
  if (status === 'offline' && !showOffline) return null

  return (
    <div
      className={cn(
        'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-background',
        STATUS_CLASS[status],
        className
      )}
      aria-hidden
    />
  )
}

export function PresenceLabel({ userId }: { userId: string }) {
  const { getStatus, getLastSeen } = usePresence()
  const { locale, t } = useTranslation()
  const status = getStatus(userId)

  if (status === 'online') {
    return <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{t('presence.online')}</span>
  }
  if (status === 'away') {
    return <span className="text-[10px] text-amber-600 dark:text-amber-400">{t('presence.away')}</span>
  }

  const lastSeen = getLastSeen(userId)
  if (lastSeen) {
    return (
      <span className="text-[10px] text-muted-foreground">
        {t('presence.lastSeen', { time: formatLastSeen(lastSeen, locale) })}
      </span>
    )
  }
  return <span className="text-[10px] text-muted-foreground">{t('presence.offline')}</span>
}
