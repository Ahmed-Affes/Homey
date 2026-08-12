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
import { useTranslation } from '@/components/providers/I18nProvider'
import { NotificationListItem } from '@/components/notifications/NotificationListItem'
import type { Notification } from '@/types/database'
import { cn } from '@/lib/utils'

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
      if (list) setItems(list.slice(0, 10))
      setLoading(false)
    })
  }, [open, refresh])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next && unreadCount > 0) {
      void markAllRead()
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
          <span className="absolute top-1 right-1 h-4 min-w-4 px-0.5 rounded-full bg-indigo-500 text-[10px] font-semibold text-white flex items-center justify-center shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[min(100vw-2rem,24rem)] p-0 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border/60 bg-secondary/30">
          <div>
            <p className="text-sm font-semibold">{t('notifications.title')}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{t('notifications.recent')}</p>
          </div>
          {items.some((n) => !n.is_read) && (
            <button
              type="button"
              className="text-[10px] text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline shrink-0"
              onClick={() => void markAllRead()}
            >
              <CheckCheck className="h-3 w-3" /> {t('common.markAllRead')}
            </button>
          )}
        </div>

        <div className="max-h-[min(60dvh,360px)] overflow-y-auto overscroll-contain divide-y divide-border/50">
          {loading ? (
            <div className="p-8 flex justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary">
                <Bell className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">{t('common.noNotifications')}</p>
            </div>
          ) : (
            items.map((n) => (
              <NotificationListItem
                key={n.id}
                notification={n}
                locale={locale}
                compact
                onNavigate={() => {
                  void markRead([n.id])
                  setOpen(false)
                }}
              />
            ))
          )}
        </div>

        <div className="p-2.5 border-t border-border/60 bg-secondary/20">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block text-center text-xs font-medium text-indigo-600 dark:text-indigo-400 py-2 rounded-lg hover:bg-secondary/60 transition-colors"
          >
            {t('common.viewAll')}
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
