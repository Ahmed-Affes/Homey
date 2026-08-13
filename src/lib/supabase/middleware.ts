import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { needsRoleSetup } from '@/lib/roles'

const PROTECTED_ROUTES = [
  '/dashboard',
  '/chat',
  '/tasks',
  '/calendar',
  '/lists',
  '/family',
  '/memories',
  '/settings',
  '/profile',
  '/notifications',
]

async function getProfileSetupStatus(
  supabase: ReturnType<typeof createServerClient>,
  userId: string,
  metadata?: Record<string, unknown> | null
) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role_setup_complete, role')
    .eq('user_id', userId)
    .maybeSingle()

  if (error?.message?.includes('role_setup_complete')) {
    const meta = metadata as { role_setup_complete?: boolean; role?: string } | undefined
    return !needsRoleSetup(null, meta)
  }

  return !needsRoleSetup(profile, metadata as { role_setup_complete?: boolean; role?: string } | undefined)
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder',
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            supabaseResponse = NextResponse.next({
              request,
            })
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    const {
      data: { user },
    } = await supabase.auth.getUser()

    const pathname = request.nextUrl.pathname
    const isProtectedRoute = PROTECTED_ROUTES.some((route) => pathname.startsWith(route))
    const isOnboardingRoute = pathname.startsWith('/onboarding/role')

    if (isProtectedRoute && !user) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(url)
    }

    if (user) {
      const setupComplete = await getProfileSetupStatus(supabase, user.id, user.user_metadata)

      if (!setupComplete && isProtectedRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/onboarding/role'
        url.searchParams.set('next', pathname)
        return NextResponse.redirect(url)
      }

      if (setupComplete && isOnboardingRoute) {
        const url = request.nextUrl.clone()
        const next = request.nextUrl.searchParams.get('next')
        url.pathname = next && next.startsWith('/') ? next : '/dashboard'
        url.search = ''
        return NextResponse.redirect(url)
      }

      if (pathname === '/login' || pathname === '/register') {
        const redirectTo = request.nextUrl.searchParams.get('redirectTo')
        const url = request.nextUrl.clone()
        if (!setupComplete) {
          url.pathname = '/onboarding/role'
          url.searchParams.set('next', redirectTo && redirectTo.startsWith('/') ? redirectTo : '/dashboard')
        } else {
          url.pathname = redirectTo && redirectTo.startsWith('/') ? redirectTo : '/dashboard'
          url.search = ''
        }
        return NextResponse.redirect(url)
      }
    }

    if (isOnboardingRoute && !user) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('redirectTo', '/onboarding/role')
      return NextResponse.redirect(url)
    }
  } catch (err) {
    console.error('Middleware session error:', err)
    // Don't block the request — let the page load and show a client-side error if needed
  }

  return supabaseResponse
}
