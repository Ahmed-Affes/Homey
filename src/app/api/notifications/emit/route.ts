import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { emitHouseholdNotification, type EmitNotificationInput } from '@/lib/notifications/server'

/** POST — create in-app (+ push) notifications for household events */
export async function POST(request: Request) {
  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = (await request.json()) as Omit<EmitNotificationInput, 'actorUserId' | 'actorName'> & {
      actorName?: string
    }

    const { data: profile } = await serverSupabase
      .from('profiles')
      .select('full_name, household_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id || profile.household_id !== body.householdId) {
      return NextResponse.json({ error: 'Invalid household' }, { status: 403 })
    }

    const result = await emitHouseholdNotification({
      ...body,
      actorUserId: user.id,
      actorName: body.actorName || profile.full_name || 'Someone',
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to emit notification' },
      { status: 500 }
    )
  }
}
