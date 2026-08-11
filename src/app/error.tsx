'use client'

import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('App error:', error)
  }, [error])

  const isEnvError = error.message.includes('Missing Supabase env')

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="max-w-md w-full studio-panel p-8 space-y-4 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        {isEnvError ? (
          <p className="text-sm text-muted-foreground leading-relaxed">
            Production is missing Supabase environment variables. In Vercel → Project → Settings → Environment Variables, add{' '}
            <code className="text-indigo-500">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code className="text-indigo-500">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then redeploy.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{error.message || 'An unexpected error occurred.'}</p>
        )}
        <div className="flex gap-2 justify-center pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-secondary"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  )
}
