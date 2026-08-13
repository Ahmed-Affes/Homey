'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const GIS_SCRIPT = 'https://accounts.google.com/gsi/client'
const PHOTOS_SCOPE = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly'

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: { access_token?: string; error?: string }) => void
          }) => { requestAccessToken: () => void }
        }
      }
    }
  }
}

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Google script failed')))
      return
    }
    const script = document.createElement('script')
    script.src = GIS_SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Google script failed'))
    document.head.appendChild(script)
  })
}

export function useGooglePhotosToken() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
  const tokenRef = useRef<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!clientId) return
    void loadGisScript().then(() => setReady(true)).catch(() => setReady(false))
  }, [clientId])

  const requestToken = useCallback((): Promise<string> => {
    if (!clientId) return Promise.reject(new Error('Google Photos not configured'))
    return loadGisScript().then(
      () =>
        new Promise((resolve, reject) => {
          const client = window.google!.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: PHOTOS_SCOPE,
            callback: (response) => {
              if (response.error || !response.access_token) {
                reject(new Error(response.error || 'Google sign-in cancelled'))
                return
              }
              tokenRef.current = response.access_token
              resolve(response.access_token)
            },
          })
          client.requestAccessToken()
        })
    )
  }, [clientId])

  return {
    configured: !!clientId,
    ready,
    requestToken,
    getToken: () => tokenRef.current,
  }
}

export async function pollGooglePickerSession(
  sessionId: string,
  accessToken: string,
  pollIntervalMs: number,
  maxAttempts = 120
): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    const url = new URL('/api/memories/google/session', window.location.origin)
    url.searchParams.set('sessionId', sessionId)
    url.searchParams.set('accessToken', accessToken)
    const res = await fetch(url.toString())
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || 'Picker session failed')
    if (json.mediaItemsSet) return true
    await new Promise((r) => setTimeout(r, pollIntervalMs))
  }
  throw new Error('Timed out waiting for Google Photos selection')
}
