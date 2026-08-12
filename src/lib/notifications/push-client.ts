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
  | { ok: false; reason: PushSupportReason | 'denied' | 'failed' }

export async function subscribeToPush(): Promise<PushSubscribeResult> {
  const support = getPushSupport()
  if (!support.supported) {
    return { ok: false, reason: support.reason || 'no-push' }
  }

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return { ok: false, reason: 'denied' }
  }

  const reg = await registerServiceWorker()
  if (!reg) return { ok: false, reason: 'no-sw' }

  const ready = await navigator.serviceWorker.ready
  let sub = await ready.pushManager.getSubscription()
  if (!sub) {
    sub = await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    })
  }

  const res = await fetch('/api/notifications/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), userAgent: navigator.userAgent }),
  })
  return res.ok ? { ok: true } : { ok: false, reason: 'failed' }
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
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    return !!sub
  } catch {
    return false
  }
}

export async function sendTestPush(): Promise<boolean> {
  const res = await fetch('/api/notifications/push/test', { method: 'POST' })
  return res.ok
}
