import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncHouseholdBirthdayEvents } from '@/lib/calendar/birthdayEvents'

/** POST — sync birthday milestone events for the current household */
export async function POST() {
  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('household_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ success: true, synced: 0 })
    }

    await syncHouseholdBirthdayEvents(admin, profile.household_id)
    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to sync birthdays'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
