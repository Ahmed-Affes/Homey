import { createBrowserClient } from '@supabase/ssr'
import { getBrowserCookieHandlers } from '@/lib/supabase/browserCookies'

/** Placeholder so @supabase/ssr never throws during render on a stale deploy missing env vars. */
const PLACEHOLDER_URL = 'https://placeholder.supabase.co'
const PLACEHOLDER_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDk5MDk2MDAsImV4cCI6MTk2NTQ4NTYwMH0.placeholder'

let browserClient: ReturnType<typeof createBrowserClient> | undefined

/** Singleton browser client — required for stable Realtime / Presence channels. */
export function createClient() {
  if (browserClient) return browserClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const cookieHandlers = getBrowserCookieHandlers()

  if (!url || !key) {
    if (typeof window !== 'undefined') {
      console.error(
        '[Homey] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Add them in Vercel env vars and redeploy.'
      )
    }
    browserClient = createBrowserClient(PLACEHOLDER_URL, PLACEHOLDER_KEY, { cookies: cookieHandlers })
    return browserClient
  }

  browserClient = createBrowserClient(url, key, { cookies: cookieHandlers })
  return browserClient
}
