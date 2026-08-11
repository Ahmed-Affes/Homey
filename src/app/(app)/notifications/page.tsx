'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { useTranslation } from '@/components/providers/I18nProvider'
import { formatNotificationText } from '@/lib/notifications/types'
import type { Notification } from '@/types/database'
import { Button } from '@/components/ui/button'
import { useNotifications } from '@/components/providers/NotificationsProvider'

export default function NotificationsPage() {
  const { locale, t } = useTranslation()
  const { refresh, markAllRead } = useNotifications()
  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    refresh().then((list) => {
      if (list) setItems(list)
      setLoading(false)
    })
  }, [refresh])

  return (
    <PageTransition className="space-y-5 max-w-2xl mx-auto">
      <PageHeader
        title={t('notifications.title')}
        description={t('common.viewAll')}
        actions={
          items.some((n) => !n.is_read) ? (
            <Button variant="outline" size="sm" className="rounded-lg" onClick={() => { markAllRead(); setItems((p) => p.map((n) => ({ ...n, is_read: true }))) }}>
              {t('common.markAllRead')}
            </Button>
          ) : undefined
        }
      />
      {loading ? (
        <div className="studio-panel p-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="studio-panel p-12 text-center text-sm text-muted-foreground">
          {t('common.noNotifications')}
        </div>
      ) : (
        <div className="studio-panel divide-y divide-border/60 overflow-hidden">
          {items.map((n) => {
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
                className={`block px-4 py-3 hover:bg-secondary/40 transition-colors ${!n.is_read ? 'bg-indigo-500/5' : ''}`}
              >
                <p className="text-sm font-medium">{title}</p>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {new Date(n.created_at).toLocaleString(locale === 'ar' ? 'ar' : locale === 'fr' ? 'fr' : 'en')}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </PageTransition>
  )
}
