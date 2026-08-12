'use client'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

export type PushSupportReason =
  | 'no-sw'
  | 'no-push'
  | 'no-vapid'
  | 'ios-not-installed'
  | 'insecure-context'

export type PushSupport = {
  supported: boolean
  reason?: PushSupportReason
}

export function getPushSupport(): PushSupport {
  if (typeof window === 'undefined') return { supported: false, reason: 'no-sw' }
  if (!window.isSecureContext) return { supported: false, reason: 'insecure-context' }
  if (!('serviceWorker' in navigator)) return { supported: false, reason: 'no-sw' }
  if (!('PushManager' in window)) return { supported: false, reason: 'no-push' }
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return { supported: false, reason: 'no-vapid' }

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true

  if (isIOS && !isStandalone) {
    return { supported: false, reason: 'ios-not-installed' }
  }

  return { supported: true }
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return null
  }
}

export type PushSubscribeResult =
  | { ok: true }
  | { ok: false; reason: PushSupportReason | 'denied' | 'failed'; message?: string }

async function createPushSubscription(): Promise<PushSubscription | null> {
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  if (!vapidKey) return null

  const reg = await registerServiceWorker()
  if (!reg) return null

  const ready = await navigator.serviceWorker.ready
  const key = urlBase64ToUint8Array(vapidKey)

  let sub = await ready.pushManager.getSubscription()
  if (sub) return sub

  try {
    return await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  } catch {
    const stale = await ready.pushManager.getSubscription()
    if (stale) await stale.unsubscribe()
    return await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  }
}

export async function subscribeToPush(): Promise<PushSubscribeResult> {
  const support = getPushSupport()
  if (!support.supported) {
    return { ok: false, reason: support.reason || 'no-push' }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return { ok: false, reason: 'denied' }
  }

  const sub = await createPushSubscription()
  if (!sub) return { ok: false, reason: 'failed', message: 'Could not create push subscription' }

  const res = await fetch('/api/notifications/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), userAgent: navigator.userAgent }),
  })

  if (res.ok) return { ok: true }

  let message = 'Server rejected subscription'
  try {
    const json = (await res.json()) as { error?: string }
    if (json.error) message = json.error
  } catch {
    /* ignore */
  }
  return { ok: false, reason: 'failed', message }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (sub) await sub.unsubscribe()
  } catch {
    /* ignore */
  }
  const res = await fetch('/api/notifications/push/subscribe', { method: 'DELETE' })
  return res.ok
}

export async function isPushSubscribed(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') return false
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    return !!sub
  } catch {
    return false
  }
}

/** Sync browser subscription with server (fixes allowed-but-off state). */
export async function syncPushRegistration(): Promise<boolean> {
  if (Notification.permission !== 'granted') return false
  const subscribed = await isPushSubscribed()
  if (!subscribed) return false
  const result = await subscribeToPush()
  return result.ok
}

export async function sendTestPush(): Promise<boolean> {
  const res = await fetch('/api/notifications/push/test', { method: 'POST' })
  return res.ok
}

export function getNotificationPermission(): NotificationPermission {
  if (typeof Notification === 'undefined') return 'denied'
  return Notification.permission
}
