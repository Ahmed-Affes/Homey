import { createAdminClient } from '@/lib/supabase/admin'
import webpush from 'web-push'
import type { NotificationMetadata, NotificationType } from './types'
import { NOTIFICATION_LINKS } from './types'
import { buildNotificationLink } from './buildLink'
import { translateNotificationType, DEFAULT_LOCALE } from '@/lib/i18n'

export interface EmitNotificationInput {
  householdId: string
  type: NotificationType
  actorUserId: string
  actorName: string
  excludeUserIds?: string[]
  targetUserIds?: string[]
  metadata?: NotificationMetadata
  link?: string
}

function getVapidConfigured() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) return false
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:support@homey.app',
    publicKey,
    privateKey
  )
  return true
}

async function sendPushToUser(userId: string, title: string, body: string, link?: string) {
  if (!getVapidConfigured()) return

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('push_enabled, presence_mode')
    .eq('user_id', userId)
    .maybeSingle()

  if (profile?.push_enabled === false) return
  if (profile?.presence_mode === 'dnd') return

  const { data: subs } = await admin
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId)

  if (!subs?.length) return

  const payload = JSON.stringify({ title, body, link: link || '/dashboard', icon: '/icon-192.png' })

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        )
      } catch (err: unknown) {
        const status = (err as { statusCode?: number })?.statusCode
        if (status === 404 || status === 410) {
          await admin.from('push_subscriptions').delete().eq('id', sub.id)
        }
      }
    })
  )
}

export async function emitHouseholdNotification(input: EmitNotificationInput) {
  const admin = createAdminClient()
  const {
    householdId,
    type,
    actorUserId,
    actorName,
    excludeUserIds = [],
    targetUserIds,
    metadata = {},
    link,
  } = input

  const meta: NotificationMetadata = { ...metadata, actor: actorName }

  let recipientIds: string[] = targetUserIds || []

  if (!targetUserIds?.length) {
    const { data: members } = await admin
      .from('profiles')
      .select('user_id')
      .eq('household_id', householdId)

    recipientIds =
      members
        ?.map((m) => m.user_id)
        .filter((id) => id !== actorUserId && !excludeUserIds.includes(id)) || []
  }

  const resolvedLink = link || buildNotificationLink(type, meta)

  const rows = recipientIds.map((userId) => {
    const title = translateNotificationType(DEFAULT_LOCALE, type, meta as Record<string, string | number>)
    return {
      user_id: userId,
      household_id: householdId,
      type,
      title,
      body: meta.title || meta.item || meta.list || null,
      link: resolvedLink,
      metadata: meta,
      is_read: false,
    }
  })

  if (!rows.length) return { count: 0 }

  const { data: inserted, error } = await admin.from('notifications').insert(rows).select('id, user_id')
  if (error) throw error

  await Promise.allSettled(
    (inserted || []).map(async (n) => {
      const row = rows.find((r) => r.user_id === n.user_id)
      if (row) {
        await sendPushToUser(n.user_id, row.title, row.body || '', row.link)
      }
    })
  )

  return { count: rows.length }
}
