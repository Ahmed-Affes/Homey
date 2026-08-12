import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import webpush from 'web-push'

export async function POST() {
  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    const privateKey = process.env.VAPID_PRIVATE_KEY
    if (!publicKey || !privateKey) {
      return NextResponse.json({ error: 'Push not configured on server' }, { status: 503 })
    }

    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:support@homey.app',
      publicKey,
      privateKey
    )

    const admin = createAdminClient()
    const { data: subs } = await admin.from('push_subscriptions').select('*').eq('user_id', user.id)
    if (!subs?.length) {
      return NextResponse.json({ error: 'No push subscription on this device' }, { status: 404 })
    }

    const payload = JSON.stringify({
      title: 'Homey',
      body: 'Push notifications are working on this device.',
      link: '/settings',
      icon: '/icon-192.png',
    })

    await Promise.allSettled(
      subs.map((sub) =>
        webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        )
      )
    )

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Test push failed' },
      { status: 500 }
    )
  }
}
