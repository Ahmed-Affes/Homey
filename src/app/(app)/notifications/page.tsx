'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { useTranslation } from '@/components/providers/I18nProvider'
import { NotificationListItem } from '@/components/notifications/NotificationListItem'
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
        <div className="studio-panel overflow-hidden rounded-2xl divide-y divide-border/60">
          {items.map((n) => (
            <NotificationListItem key={n.id} notification={n} locale={locale} />
          ))}
        </div>
      )}
    </PageTransition>
  )
}
