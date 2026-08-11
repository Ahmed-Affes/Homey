'use client'

import { cn } from '@/lib/utils'
import { usePresenceOptional } from '@/components/providers/PresenceProvider'
import { useTranslation } from '@/components/providers/I18nProvider'

function formatLastSeen(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return locale === 'ar' ? 'الآن' : locale === 'fr' ? 'À l\'instant' : 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

export function PresenceLabel({ userId }: { userId: string }) {
  const presence = usePresenceOptional()
  const { locale, t } = useTranslation()
  if (!presence) return null

  const status = presence.getStatus(userId)

  if (status === 'online' || status === 'away') {
    return <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{t('presence.online')}</span>
  }

  const lastSeen = presence.getLastSeen(userId)
  if (lastSeen) {
    return (
      <span className="text-[10px] text-muted-foreground">
        {t('presence.lastSeen', { time: formatLastSeen(lastSeen, locale) })}
      </span>
    )
  }
  return <span className="text-[10px] text-muted-foreground">{t('presence.offline')}</span>
}
