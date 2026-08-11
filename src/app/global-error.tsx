'use client'

import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Global error:', error)
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#09090b', color: '#fafafa' }}>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ maxWidth: 420, textAlign: 'center' }}>
            <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Something went wrong</h1>
            <p style={{ fontSize: 14, color: '#a1a1aa', lineHeight: 1.6, marginBottom: 20 }}>
              {error.digest
                ? 'A server error occurred. Try redeploying on Vercel after confirming env vars are set.'
                : 'Try clearing your browser cache (Ctrl+Shift+R) or site data for homey-delta.vercel.app, then reload.'}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => reset()}
                style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#6366f1', color: '#fff', cursor: 'pointer', fontSize: 14 }}
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #3f3f46', background: 'transparent', color: '#fafafa', cursor: 'pointer', fontSize: 14 }}
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      </body>
    </html>
  )
}
