'use client'

import { cn } from '@/lib/utils'
import { usePresenceOptional } from '@/components/providers/PresenceProvider'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { PresenceMode } from '@/types/database'

function formatLastSeen(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return locale === 'ar' ? 'الآن' : locale === 'fr' ? 'À l\'instant' : 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

function modeLabel(mode: PresenceMode, activity: string, t: (k: string) => string): string {
  if (mode === 'invisible') return t('presence.invisible')
  if (mode === 'dnd') return t('presence.dnd')
  if (mode === 'sleeping') return t('presence.sleeping')
  if (activity === 'away') return t('presence.away')
  if (activity === 'offline') return t('presence.offline')
  return t('presence.online')
}

export function presenceDotClass(mode: PresenceMode, activity: string): string {
  if (mode === 'invisible' || activity === 'offline') return 'bg-zinc-400 dark:bg-zinc-600'
  if (mode === 'dnd') return 'bg-red-500 ring-red-500/30'
  if (mode === 'sleeping') return 'bg-indigo-500'
  if (activity === 'away') return 'bg-yellow-500 ring-yellow-500/30'
  return 'bg-emerald-500 ring-emerald-500/30'
}

/** Dot + ring for avatar overlays */
export function presenceDotRingClass(mode: PresenceMode, activity: string): string {
  const base = presenceDotClass(mode, activity)
  return cn(base, mode === 'dnd' || activity === 'away' || (mode === 'online' && activity === 'online') ? 'ring-2 ring-background' : 'ring-2 ring-background')
}

export function PresenceLabel({ userId }: { userId: string }) {
  const presence = usePresenceOptional()
  const { locale, t } = useTranslation()
  if (!presence) return null

  const { activity, mode } = presence.getDisplayStatus(userId)

  if (activity === 'offline' && mode !== 'invisible') {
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

  const label = modeLabel(mode, activity, t)
  const color =
    mode === 'dnd'
      ? 'text-red-600 dark:text-red-400'
      : mode === 'sleeping'
        ? 'text-indigo-600 dark:text-indigo-400'
        : mode === 'invisible'
          ? 'text-muted-foreground'
          : activity === 'away'
            ? 'text-yellow-600 dark:text-yellow-400'
            : 'text-emerald-600 dark:text-emerald-400'

  return <span className={cn('text-[10px]', color)}>{label}</span>
}
