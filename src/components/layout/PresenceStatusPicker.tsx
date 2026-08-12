'use client'

import { Check, Circle, EyeOff, Moon, BellOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePresence } from '@/components/providers/PresenceProvider'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import type { PresenceMode } from '@/types/database'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { presenceDotClass } from '@/components/ui/PresenceIndicator'

const MODES: { id: PresenceMode; icon: typeof Circle; color: string }[] = [
  { id: 'online', icon: Circle, color: 'text-emerald-500' },
  { id: 'invisible', icon: EyeOff, color: 'text-muted-foreground' },
  { id: 'dnd', icon: BellOff, color: 'text-rose-500' },
  { id: 'sleeping', icon: Moon, color: 'text-indigo-500' },
]

export function PresenceStatusPicker({ compact }: { compact?: boolean }) {
  const { selfMode, setPresenceMode, getActivity } = usePresence()
  const { userProfile } = useHouseholdStore()
  const { t } = useTranslation()
  const activity = userProfile?.user_id ? getActivity(userProfile.user_id) : 'online'

  const dotClass = presenceDotClass(selfMode, activity)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex items-center justify-center rounded-lg border border-border/70 bg-secondary/40 hover:bg-secondary/70 gap-2 font-medium transition-colors',
          compact ? 'h-9 w-9' : 'h-9 px-2.5'
        )}
        title={t('presence.setStatus')}
      >
        <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', dotClass)} />
        {!compact && (
          <span className="text-xs hidden lg:inline max-w-[88px] truncate">
            {t(`presence.mode.${selfMode}`)}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl">
        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
          {t('presence.setStatus')}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {MODES.map(({ id, icon: Icon, color }) => (
          <DropdownMenuItem
            key={id}
            onClick={() => void setPresenceMode(id)}
            className="gap-2.5 cursor-pointer rounded-lg"
          >
            <Icon className={cn('h-4 w-4 shrink-0', color)} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{t(`presence.mode.${id}`)}</p>
              <p className="text-[10px] text-muted-foreground leading-tight">{t(`presence.modeDesc.${id}`)}</p>
            </div>
            {selfMode === id && <Check className="h-4 w-4 text-indigo-500 shrink-0" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
