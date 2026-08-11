'use client'

import { useEffect } from 'react'
import { registerServiceWorker } from '@/lib/notifications/push-client'

/** Registers the service worker for web push (background notifications). */
export function PushRegistration() {
  useEffect(() => {
    registerServiceWorker()
  }, [])
  return null
}
