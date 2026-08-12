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
  | 'browser-blocked'
  | 'denied'

export type PushSupport = {
  supported: boolean
  reason?: PushSupportReason
  browserName?: string
  browserHint?: string
}

export type PushSubscribeResult =
  | { ok: true }
  | { ok: false; reason: PushSupportReason | 'failed'; message?: string }

export type PushTestResult =
  | { ok: true; local: boolean; remote: boolean }
  | { ok: false; reason: string }

type BraveNavigator = Navigator & { brave?: { isBrave?: () => Promise<boolean> } }

export async function detectBrowserName(): Promise<string> {
  if (typeof navigator === 'undefined') return 'Browser'
  const nav = navigator as BraveNavigator
  if (nav.brave?.isBrave) {
    try {
      if (await nav.brave.isBrave()) return 'Brave'
    } catch {
      /* ignore */
    }
  }
  const ua = navigator.userAgent
  if (/Edg\//.test(ua)) return 'Edge'
  if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) return 'Chrome'
  if (/Firefox\//.test(ua)) return 'Firefox'
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'Safari'
  return 'Browser'
}

export async function isBraveBrowser(): Promise<boolean> {
  return (await detectBrowserName()) === 'Brave'
}

function getBrowserPushHint(browserName: string): string | undefined {
  if (browserName === 'Brave') {
    return 'Brave often blocks push by default. Use Edge or Chrome, or open brave://settings/privacy and allow notifications for this site.'
  }
  return undefined
}

export function getPushSupport(): PushSupport {
  if (typeof window === 'undefined') return { supported: false, reason: 'no-sw' }
  if (!window.isSecureContext) return { supported: false, reason: 'insecure-context' }
  if (!('serviceWorker' in navigator)) return { supported: false, reason: 'no-sw' }
  if (!('PushManager' in window)) return { supported: false, reason: 'no-push' }
  if (!('Notification' in window)) return { supported: false, reason: 'no-push' }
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

  if (Notification.permission === 'denied') {
    return { supported: false, reason: 'denied' }
  }

  return { supported: true }
}

export async function getPushSupportDetailed(): Promise<PushSupport> {
  const base = getPushSupport()
  const browserName = await detectBrowserName()
  const browserHint = getBrowserPushHint(browserName)

  if (!base.supported) {
    return { ...base, browserName, browserHint }
  }

  if (browserName === 'Brave') {
    return {
      supported: false,
      reason: 'browser-blocked',
      browserName,
      browserHint,
    }
  }

  return { ...base, browserName, browserHint }
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  } catch {
    return null
  }
}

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
    try {
      return await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    } catch {
      return null
    }
  }
}

/** Shows an OS-level banner via the service worker (not an in-app toast). */
export async function showLocalTestNotification(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false
  if (Notification.permission !== 'granted') return false

  try {
    const reg = await registerServiceWorker()
    if (!reg) return false
    await reg.showNotification('Homey', {
      body: 'If you see this outside the app, OS notifications work on this device.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'homey-test-local',
      data: { link: '/settings' },
    })
    return true
  } catch {
    return false
  }
}

export async function subscribeToPush(): Promise<PushSubscribeResult> {
  const support = await getPushSupportDetailed()
  if (!support.supported) {
    return {
      ok: false,
      reason: support.reason || 'no-push',
      message: support.browserHint,
    }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return { ok: false, reason: 'denied' }
  }

  const sub = await createPushSubscription()
  if (!sub) {
    const browserName = await detectBrowserName()
    return {
      ok: false,
      reason: browserName === 'Brave' ? 'browser-blocked' : 'failed',
      message: getBrowserPushHint(browserName) || 'Could not create push subscription',
    }
  }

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

export async function syncPushRegistration(): Promise<boolean> {
  if (Notification.permission !== 'granted') return false
  const subscribed = await isPushSubscribed()
  if (!subscribed) return false
  const result = await subscribeToPush()
  return result.ok
}

export async function sendTestPush(): Promise<PushTestResult> {
  const local = await showLocalTestNotification()

  const res = await fetch('/api/notifications/push/test', { method: 'POST' })
  const remote = res.ok

  if (local || remote) {
    return { ok: true, local, remote }
  }

  let reason = 'Could not deliver a test notification'
  try {
    const json = (await res.json()) as { error?: string }
    if (json.error) reason = json.error
  } catch {
    /* ignore */
  }
  return { ok: false, reason }
}

export function getNotificationPermission(): NotificationPermission {
  if (typeof Notification === 'undefined') return 'denied'
  return Notification.permission
}

export function isDocumentVisible(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'visible'
}
