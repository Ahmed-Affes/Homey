'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Bell, CheckCheck, Loader2, Sparkles } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { buttonVariants } from '@/components/ui/button'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { useTranslation } from '@/components/providers/I18nProvider'
import { NotificationListItem } from '@/components/notifications/NotificationListItem'
import { splitUnreadFirst } from '@/lib/notifications/groupNotifications'
import type { Notification } from '@/types/database'
import { cn } from '@/lib/utils'

interface NotificationBellProps {
  markAllRead: () => Promise<void>
  markRead: (ids: string[]) => Promise<void>
  fetchPage: (opts?: { limit?: number; filter?: 'all' | 'unread' }) => Promise<{
    notifications: Notification[]
    unread: number
    hasMore: boolean
    nextCursor: string | null
  } | null>
}

export function NotificationBell({ markAllRead, markRead, fetchPage }: NotificationBellProps) {
  const { unreadCount, setUnreadCount } = useHouseholdStore()
  const { locale, t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    fetchPage({ limit: 20 }).then((page) => {
      if (page) {
        setItems(page.notifications)
        setUnreadCount(page.unread)
      }
      setLoading(false)
    })
  }, [open, fetchPage, setUnreadCount])

  const { unread, read } = splitUnreadFirst(items)
  const hasUnread = unread.length > 0

  const handleMarkAllRead = async () => {
    await markAllRead()
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    setUnreadCount(0)
  }

  const handleItemClick = (id: string) => {
    void markRead([id])
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    setUnreadCount(Math.max(0, unreadCount - 1))
    setOpen(false)
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'relative h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground'
        )}
        aria-label={t('notifications.title')}
      >
        <Bell className="h-4.5 w-4.5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 h-4 min-w-4 px-0.5 rounded-full bg-indigo-500 text-[10px] font-semibold text-white flex items-center justify-center shadow-sm ring-2 ring-background">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(100vw-1.5rem,22rem)] p-0 overflow-hidden rounded-2xl border border-border/80 bg-popover text-popover-foreground shadow-2xl"
      >
        <div className="relative overflow-hidden border-b border-border/60">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent pointer-events-none" />
          <div className="relative flex items-start justify-between gap-3 px-4 py-3.5">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 ring-1 ring-indigo-500/20">
                <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="min-w-0 pt-0.5">
                <p className="text-sm font-semibold leading-none">{t('notifications.title')}</p>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  {unreadCount > 0
                    ? t('notifications.unreadCount', { n: unreadCount })
                    : t('notifications.allCaughtUpShort')}
                </p>
              </div>
            </div>
            {hasUnread && (
              <button
                type="button"
                className="shrink-0 text-[10px] font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline px-2 py-1 rounded-md hover:bg-indigo-500/10 transition-colors"
                onClick={() => void handleMarkAllRead()}
              >
                <CheckCheck className="h-3 w-3" />
                {t('common.markAllRead')}
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[min(65dvh,420px)] overflow-y-auto overscroll-contain">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3 animate-pulse">
                  <div className="h-9 w-9 rounded-xl bg-secondary shrink-0" />
                  <div className="flex-1 space-y-2 pt-0.5">
                    <div className="h-2 w-12 rounded bg-secondary" />
                    <div className="h-3 w-full rounded bg-secondary" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/10 to-violet-500/10 border border-indigo-500/10">
                <Sparkles className="h-6 w-6 text-indigo-500" />
              </div>
              <div>
                <p className="text-sm font-medium">{t('notifications.allCaughtUp')}</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-[14rem] mx-auto leading-relaxed">
                  {t('notifications.emptyBellDesc')}
                </p>
              </div>
            </div>
          ) : (
            <div>
              {unread.length > 0 && (
                <div>
                  <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {t('notifications.newSection')}
                  </p>
                  <div className="divide-y divide-border/40">
                    {unread.map((n) => (
                      <NotificationListItem
                        key={n.id}
                        notification={n}
                        locale={locale}
                        compact
                        onNavigate={() => handleItemClick(n.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
              {read.length > 0 && (
                <div>
                  {unread.length > 0 && (
                    <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t('notifications.earlierSection')}
                    </p>
                  )}
                  <div className="divide-y divide-border/40">
                    {read.map((n) => (
                      <NotificationListItem
                        key={n.id}
                        notification={n}
                        locale={locale}
                        compact
                        onNavigate={() => handleItemClick(n.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-border/60 bg-secondary/20 p-2">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 py-2.5 rounded-xl hover:bg-secondary/60 transition-colors"
          >
            {t('notifications.viewAllActivity')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
