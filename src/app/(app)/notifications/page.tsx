'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { EmptyState } from '@/components/design/EmptyState'
import { useTranslation } from '@/components/providers/I18nProvider'
import { NotificationListItem } from '@/components/notifications/NotificationListItem'
import { groupNotificationsByDate, type NotificationGroupKey } from '@/lib/notifications/groupNotifications'
import type { Notification } from '@/types/database'
import { Button } from '@/components/ui/button'
import { useNotifications } from '@/components/providers/NotificationsProvider'

const PAGE_SIZE = 30

function groupLabel(key: NotificationGroupKey, t: (k: string) => string) {
  const map: Record<NotificationGroupKey, string> = {
    today: t('notifications.today'),
    yesterday: t('notifications.yesterday'),
    thisWeek: t('notifications.thisWeek'),
    earlier: t('notifications.earlier'),
  }
  return map[key]
}

export default function NotificationsPage() {
  const { locale, t } = useTranslation()
  const { fetchPage, markAllRead, markRead } = useNotifications()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [items, setItems] = useState<Notification[]>([])
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const loadInitial = useCallback(async (nextFilter: 'all' | 'unread') => {
    setLoading(true)
    setItems([])
    setCursor(null)
    setHasMore(false)
    const page = await fetchPage({ limit: PAGE_SIZE, filter: nextFilter })
    if (page) {
      setItems(page.notifications)
      setUnreadTotal(page.unread)
      setHasMore(page.hasMore)
      setCursor(page.nextCursor)
    }
    setLoading(false)
  }, [fetchPage])

  useEffect(() => {
    void loadInitial(filter)
  }, [filter, loadInitial])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || !cursor) return
    setLoadingMore(true)
    const page = await fetchPage({ limit: PAGE_SIZE, cursor, filter })
    if (page) {
      setItems((prev) => {
        const seen = new Set(prev.map((n) => n.id))
        const merged = [...prev]
        for (const n of page.notifications) {
          if (!seen.has(n.id)) merged.push(n)
        }
        return merged
      })
      setUnreadTotal(page.unread)
      setHasMore(page.hasMore)
      setCursor(page.nextCursor)
    }
    setLoadingMore(false)
  }, [cursor, fetchPage, filter, hasMore, loadingMore])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore()
      },
      { rootMargin: '200px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadMore])

  const handleMarkAllRead = async () => {
    await markAllRead()
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    setUnreadTotal(0)
  }

  const handleItemNavigate = (id: string) => {
    void markRead([id])
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    setUnreadTotal((c) => Math.max(0, c - 1))
  }

  const grouped = groupNotificationsByDate(items)
  const unreadInView = items.filter((n) => !n.is_read).length

  return (
    <PageTransition className="space-y-5 max-w-3xl mx-auto">
      <PageHeader
        badge={t('notifications.title')}
        title={t('notifications.title')}
        description={t('notifications.pageDesc')}
        actions={
          unreadTotal > 0 ? (
            <Button variant="outline" size="sm" className="rounded-lg gap-1.5" onClick={() => void handleMarkAllRead()}>
              <CheckCheck className="h-3.5 w-3.5" />
              {t('common.markAllRead')}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1 rounded-xl bg-secondary/50 border border-border/60 w-fit">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
              filter === 'all' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t('notifications.all')}
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5',
              filter === 'unread' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t('notifications.unreadOnly')}
            {unreadTotal > 0 && (
              <span className="h-4 min-w-4 px-1 rounded-full bg-indigo-500 text-[10px] font-semibold text-white flex items-center justify-center">
                {unreadTotal > 99 ? '99+' : unreadTotal}
              </span>
            )}
          </button>
        </div>

        {!loading && items.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {filter === 'unread'
              ? t('notifications.showingUnread', { n: items.length })
              : t('notifications.showingLoaded', { n: items.length, unread: unreadInView })}
          </p>
        )}
      </div>

      {loading ? (
        <div className="studio-panel rounded-2xl overflow-hidden divide-y divide-border/50">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3 px-4 py-4 animate-pulse">
              <div className="h-11 w-11 rounded-xl bg-secondary shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-2.5 w-16 rounded bg-secondary" />
                <div className="h-3.5 w-3/4 rounded bg-secondary" />
                <div className="h-2.5 w-12 rounded bg-secondary" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="studio-panel rounded-2xl">
          <EmptyState
            icon={Bell}
            title={filter === 'unread' ? t('notifications.allCaughtUp') : t('common.noNotifications')}
            description={filter === 'unread' ? t('notifications.allCaughtUpDesc') : t('notifications.emptyDesc')}
            variant="compact"
          />
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ key, items: groupItems }) => (
            <section key={key} className="space-y-2">
              <div className="sticky top-[calc(var(--header-height,4rem)+0.5rem)] z-10 py-1">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                  {groupLabel(key, t)}
                </h2>
              </div>
              <div className="studio-panel rounded-2xl overflow-hidden divide-y divide-border/50 shadow-sm">
                {groupItems.map((n) => (
                  <NotificationListItem
                    key={n.id}
                    notification={n}
                    locale={locale}
                    showChevron
                    onNavigate={() => handleItemNavigate(n.id)}
                  />
                ))}
              </div>
            </section>
          ))}

          <div ref={sentinelRef} className="py-2 flex justify-center min-h-[2rem]">
            {loadingMore && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                {t('notifications.loadingMore')}
              </div>
            )}
            {!hasMore && items.length > 0 && (
              <p className="text-xs text-muted-foreground">{t('notifications.endOfList')}</p>
            )}
          </div>
        </div>
      )}
    </PageTransition>
  )
}
