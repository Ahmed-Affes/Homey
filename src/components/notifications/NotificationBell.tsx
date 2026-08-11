'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, Loader2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { buttonVariants } from '@/components/ui/button'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { formatNotificationText } from '@/lib/notifications/types'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Notification } from '@/types/database'
import { cn } from '@/lib/utils'

function timeAgo(iso: string, locale: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return locale === 'ar' ? 'الآن' : locale === 'fr' ? 'À l\'instant' : 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

interface NotificationBellProps {
  refresh: () => Promise<Notification[] | undefined>
  markAllRead: () => Promise<void>
  markRead: (ids: string[]) => Promise<void>
}

export function NotificationBell({ refresh, markAllRead, markRead }: NotificationBellProps) {
  const { unreadCount } = useHouseholdStore()
  const { locale, t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    refresh().then((list) => {
      if (list) setItems(list.slice(0, 12))
      setLoading(false)
    })
  }, [open, refresh])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next && unreadCount > 0) {
      markAllRead()
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'relative h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground'
        )}
        aria-label={t('notifications.title')}
      >
        <Bell className="h-4.5 w-4.5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 h-4 min-w-4 px-0.5 rounded-full bg-indigo-500 text-[10px] font-semibold text-white flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(100vw-2rem,22rem)] p-0 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/60">
          <p className="text-sm font-semibold">{t('notifications.title')}</p>
          {items.some((n) => !n.is_read) && (
            <button
              type="button"
              className="text-[10px] text-indigo-500 flex items-center gap-1 hover:underline"
              onClick={() => markAllRead()}
            >
              <CheckCheck className="h-3 w-3" /> {t('common.markAllRead')}
            </button>
          )}
        </div>
        <div className="max-h-[min(60dvh,320px)] overflow-y-auto">
          {loading ? (
            <div className="p-6 flex justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">{t('common.noNotifications')}</p>
          ) : (
            items.map((n) => {
              const { title } = formatNotificationText(
                locale,
                n.type || '',
                (n.metadata as Record<string, string | number>) || {},
                n.title,
                n.body
              )
              return (
                <Link
                  key={n.id}
                  href={n.link || '/dashboard'}
                  onClick={() => markRead([n.id])}
                  className={cn(
                    'block px-3 py-2.5 border-b border-border/40 hover:bg-secondary/50 transition-colors',
                    !n.is_read && 'bg-indigo-500/5'
                  )}
                >
                  <p className="text-xs font-medium leading-snug">{title}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{timeAgo(n.created_at, locale)}</p>
                </Link>
              )
            })
          )}
        </div>
        <div className="p-2 border-t border-border/60">
          <Link href="/notifications" className="block text-center text-[11px] text-indigo-500 font-medium py-1 hover:underline">
            {t('common.viewAll')}
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
