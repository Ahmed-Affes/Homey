import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

function redirectUrl(origin: string, path: string, forwardedHost: string | null) {
  const isLocalEnv = process.env.NODE_ENV === 'development'
  if (isLocalEnv) return `${origin}${path}`
  if (forwardedHost) return `https://${forwardedHost}${path}`
  return `${origin}${path}`
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'
  const forwardedHost = request.headers.get('x-forwarded-host')

  if (!code) {
    return NextResponse.redirect(redirectUrl(origin, '/login?error=Could not authenticate user', forwardedHost))
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    const msg = encodeURIComponent(error.message || 'Could not authenticate user')
    return NextResponse.redirect(redirectUrl(origin, `/login?error=${msg}`, forwardedHost))
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.redirect(redirectUrl(origin, '/login?error=Could not authenticate user', forwardedHost))
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role_setup_complete, role')
    .eq('user_id', user.id)
    .maybeSingle()

  const needsSetup = profile?.role_setup_complete !== true &&
    !(user.user_metadata?.role_setup_complete === true)
  const safeNext = next.startsWith('/') ? next : '/dashboard'

  if (needsSetup) {
    const onboarding = `/onboarding/role?next=${encodeURIComponent(safeNext)}`
    return NextResponse.redirect(redirectUrl(origin, onboarding, forwardedHost))
  }

  return NextResponse.redirect(redirectUrl(origin, safeNext, forwardedHost))
}
