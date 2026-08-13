'use client'

import { useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import type { Notification } from '@/types/database'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { formatNotificationText } from '@/lib/notifications/types'
import { fetchNotificationsPage } from '@/lib/notifications/fetchNotifications'
import { useTranslation } from '@/components/providers/I18nProvider'
import { toast } from 'sonner'

export function useNotificationsInternal() {
  const supabase = createClient()
  const { userProfile, setUnreadCount } = useHouseholdStore()
  const { locale, t } = useTranslation()
  const localeRef = useRef(locale)
  localeRef.current = locale
  const initialLoad = useRef(true)

  const refresh = useCallback(async () => {
    if (!userProfile?.user_id) return
    const page = await fetchNotificationsPage({ limit: 25 })
    if (!page) return
    setUnreadCount(page.unread)
    return page.notifications
  }, [userProfile?.user_id, setUnreadCount])

  const fetchPage = useCallback(
    async (opts?: Parameters<typeof fetchNotificationsPage>[0]) => {
      if (!userProfile?.user_id) return null
      const page = await fetchNotificationsPage(opts)
      if (page) setUnreadCount(page.unread)
      return page
    },
    [userProfile?.user_id, setUnreadCount]
  )

  useEffect(() => {
    if (!userProfile?.user_id) return

    refresh()

    const channel = supabase
      .channel(`notifications_${userProfile.user_id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userProfile.user_id}`,
        },
        (payload: RealtimePostgresChangesPayload<Notification>) => {
          const n = payload.new as Notification
          setUnreadCount(useHouseholdStore.getState().unreadCount + 1)

          const { title } = formatNotificationText(
            localeRef.current,
            n.type || '',
            (n.metadata as Record<string, string | number>) || {},
            n.title,
            n.body
          )

          if (!initialLoad.current && typeof window !== 'undefined' && document.visibilityState === 'visible') {
            const mode = useHouseholdStore.getState().userProfile?.presence_mode
            if (mode === 'dnd') return

            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification(title, {
                  body: n.body || undefined,
                  icon: '/icon-192.png',
                  tag: n.id,
                })
              } catch {
                toast.info(title)
              }
            } else {
              toast.info(title)
            }
          }
        }
      )
      .subscribe()

    initialLoad.current = false

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userProfile?.user_id, refresh, setUnreadCount, supabase])

  const markAllRead = useCallback(async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    })
    setUnreadCount(0)
  }, [setUnreadCount])

  const markRead = useCallback(
    async (ids: string[]) => {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      await refresh()
    },
    [refresh, setUnreadCount]
  )

  return { refresh, fetchPage, markAllRead, markRead, t }
}
