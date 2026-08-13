'use client'

import { useState, useEffect } from 'react'
import { Plus, Home, Key, ChevronDown } from 'lucide-react'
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
  notifications: Pick<ReturnType<typeof useNotifications>, 'fetchPage' | 'markAllRead' | 'markRead'>
}) {
  const { currentHousehold, userProfile } = useHouseholdStore()
  const { t } = useTranslation()
  const { fetchPage, markAllRead, markRead } = notifications
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isMobile = useIsMobile()

  const profileTrigger = (
    <div className="flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-secondary/60 border border-border/60 hover:border-indigo-500/30 transition-all cursor-pointer">
      <UserAvatar
        userId={userProfile?.user_id}
        name={userProfile?.full_name}
        src={userProfile?.avatar_url}
        className="h-7 w-7 ring-2 ring-indigo-500/20"
        fallbackClassName="bg-indigo-600 text-white text-[10px] font-medium"
      />
      <div className="hidden sm:block text-left">
        <p className="text-xs font-medium text-foreground leading-none truncate max-w-[90px]">
          {userProfile?.full_name?.split(' ')[0] || t('common.user')}
        </p>
        <p className="text-[10px] text-muted-foreground mt-0.5">{getRoleLabel(userProfile?.role)}</p>
      </div>
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden sm:block" />
    </div>
  )

  return (
    <>
      <header className="sticky top-0 z-20 h-[4.5rem] glass-panel border-b border-border/60 px-4 md:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="md:hidden flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Home className="h-4 w-4" />
            </div>
            <span className="font-semibold text-lg text-foreground">Homey</span>
          </div>
          <div className="hidden md:block min-w-0">
            <h1 className="text-lg font-semibold tracking-tight text-foreground truncate">
              {currentHousehold?.name || t('common.welcome')}
            </h1>
            {currentHousehold?.invite_code && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <Key className="h-3 w-3" />
                <span className="font-mono text-indigo-500 dark:text-indigo-400">{currentHousehold.invite_code}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <PresenceStatusPicker compact={isMobile} />

          <Link href="/family">
            <Button variant="outline" size="sm" className="hidden sm:flex h-9 rounded-lg gap-1.5 text-xs font-medium border-border/80">
              <Plus className="h-3.5 w-3.5 text-indigo-500" /> {t('common.invite')}
            </Button>
          </Link>

          <LanguageSwitcher compact />
          <NotificationBell fetchPage={fetchPage} markAllRead={markAllRead} markRead={markRead} />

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
