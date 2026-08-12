'use client'

import { Check, Circle, EyeOff, BellOff, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePresence } from '@/components/providers/PresenceProvider'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import type { PresenceMode } from '@/types/database'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { presenceDotClass } from '@/components/ui/PresenceIndicator'

const MODES: {
  id: PresenceMode
  icon: typeof Circle
  dotClass: string
  labelKey: string
}[] = [
  { id: 'online', icon: Circle, dotClass: 'bg-emerald-500', labelKey: 'presence.mode.online' },
  { id: 'away', icon: Clock, dotClass: 'bg-yellow-500', labelKey: 'presence.mode.away' },
  { id: 'invisible', icon: EyeOff, dotClass: 'bg-zinc-400', labelKey: 'presence.mode.appearOffline' },
  { id: 'dnd', icon: BellOff, dotClass: 'bg-red-500', labelKey: 'presence.mode.dnd' },
]

export function PresenceStatusPicker({ compact }: { compact?: boolean }) {
  const { selfMode, setPresenceMode, getDisplayStatus } = usePresence()
  const { userProfile } = useHouseholdStore()
  const { t } = useTranslation()
  const display = userProfile?.user_id
    ? getDisplayStatus(userProfile.user_id)
    : { activity: 'online' as const, mode: 'online' as const }
  const dotClass = presenceDotClass(display.mode, display.activity)

  const triggerLabel =
    selfMode === 'dnd'
      ? t('presence.mode.dnd')
      : selfMode === 'invisible'
        ? t('presence.offline')
        : selfMode === 'away' || display.activity === 'away'
          ? t('presence.away')
          : t('presence.mode.online')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex items-center justify-center rounded-lg border border-border/60 bg-secondary/50 hover:bg-secondary/80 gap-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40',
          compact ? 'h-9 w-9' : 'h-9 px-2.5'
        )}
        title={t('presence.setStatus')}
      >
        <span className={cn('h-2.5 w-2.5 rounded-full shrink-0 ring-2 ring-background', dotClass)} />
        {!compact && (
          <span className="hidden lg:inline max-w-[96px] truncate">{triggerLabel}</span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1">
            {t('presence.setStatus')}
          </DropdownMenuLabel>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5 mb-1 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> {t('presence.online')}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-yellow-500" /> {t('presence.away')}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-zinc-400" /> {t('presence.offline')}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" /> {t('presence.dnd')}</span>
          </div>
          {MODES.map(({ id, icon: Icon, dotClass: modeDot, labelKey }) => (
            <DropdownMenuItem
              key={id}
              onClick={() => void setPresenceMode(id)}
              className="gap-2.5 cursor-pointer rounded-lg py-2"
            >
              <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-secondary/60 shrink-0">
                <span className={cn('absolute bottom-1 right-1 h-2 w-2 rounded-full ring-2 ring-popover', modeDot)} />
                <Icon className="h-4 w-4 text-muted-foreground" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium leading-tight">{t(labelKey)}</p>
                <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{t(`presence.modeDesc.${id}`)}</p>
              </div>
              {selfMode === id && <Check className="h-4 w-4 text-indigo-500 shrink-0" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
