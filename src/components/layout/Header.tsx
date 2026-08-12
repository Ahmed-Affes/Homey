'use client'

import { useState, useEffect } from 'react'
import { Plus, Home, Key, ChevronDown, Users } from 'lucide-react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { UserMenu } from '@/components/layout/UserMenu'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import type { useNotifications } from '@/components/providers/NotificationsProvider'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { PresenceStatusPicker } from '@/components/layout/PresenceStatusPicker'
import { getRoleLabel } from '@/lib/roles'
import { useTranslation } from '@/components/providers/I18nProvider'

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return isMobile
}

export function Header({
  notifications,
}: {
  notifications: Pick<ReturnType<typeof useNotifications>, 'refresh' | 'markAllRead' | 'markRead'>
}) {
  const { currentHousehold, userProfile } = useHouseholdStore()
  const { t } = useTranslation()
  const { refresh, markAllRead, markRead } = notifications
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isMobile = useIsMobile()

  const profileTrigger = (
    <div className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl bg-secondary/50 border border-border/60 hover:border-indigo-500/25 transition-all cursor-pointer">
      <UserAvatar
        userId={userProfile?.user_id}
        name={userProfile?.full_name}
        src={userProfile?.avatar_url}
        className="h-8 w-8 ring-2 ring-indigo-500/15"
        fallbackClassName="bg-indigo-600 text-white text-[10px] font-medium"
      />
      <div className="hidden sm:block text-left min-w-0">
        <p className="text-xs font-semibold text-foreground leading-none truncate max-w-[96px]">
          {userProfile?.full_name?.split(' ')[0] || t('common.user')}
        </p>
        <p className="text-[10px] text-muted-foreground mt-0.5">{getRoleLabel(userProfile?.role)}</p>
      </div>
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden sm:block shrink-0" />
    </div>
  )

  return (
    <>
      <header className="sticky top-0 z-20 h-14 glass-panel border-b border-border/50 px-3 md:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="md:hidden flex items-center gap-2 shrink-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Home className="h-4 w-4" />
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500/20 to-violet-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <Users className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold tracking-tight text-foreground truncate leading-tight">
                {currentHousehold?.name || t('common.welcome')}
              </h1>
              {currentHousehold?.invite_code && (
                <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                  <Key className="h-2.5 w-2.5 shrink-0" />
                  <span className="font-mono text-indigo-500/90">{currentHousehold.invite_code}</span>
                </p>
              )}
            </div>
          </div>
          <div className="md:hidden min-w-0">
            <p className="text-sm font-semibold truncate">{currentHousehold?.name || 'Homey'}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <PresenceStatusPicker compact={isMobile} />

          <Link href="/family">
            <Button variant="outline" size="sm" className="hidden sm:flex h-8 rounded-lg gap-1.5 text-[11px] font-medium border-border/60 bg-background/50 px-2.5">
              <Plus className="h-3.5 w-3.5 text-indigo-500" /> {t('common.invite')}
            </Button>
          </Link>

          <LanguageSwitcher compact />
          <NotificationBell refresh={refresh} markAllRead={markAllRead} markRead={markRead} />

          {isMobile ? (
            <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Open account menu">
              {profileTrigger}
            </button>
          ) : (
            <UserMenu trigger={profileTrigger} />
          )}
        </div>
      </header>

      {isMobile && (
        <UserMenu mobileOpen={mobileMenuOpen} onMobileOpenChange={setMobileMenuOpen} />
      )}
    </>
  )
}
