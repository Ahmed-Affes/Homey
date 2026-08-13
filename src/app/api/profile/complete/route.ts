import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isValidGender } from '@/lib/profileSetup'
import { syncHouseholdBirthdayEvents } from '@/lib/calendar/birthdayEvents'

/** POST — save birthday + gender and mark profile setup complete */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const birthday = typeof body?.birthday === 'string' ? body.birthday.trim() : ''
    const gender = typeof body?.gender === 'string' ? body.gender.trim() : ''

    if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
      return NextResponse.json({ error: 'Valid birthday is required (YYYY-MM-DD).' }, { status: 400 })
    }

    const birthDate = new Date(`${birthday}T12:00:00`)
    if (Number.isNaN(birthDate.getTime())) {
      return NextResponse.json({ error: 'Invalid birthday.' }, { status: 400 })
    }

    const today = new Date()
    today.setHours(23, 59, 59, 999)
    if (birthDate > today) {
      return NextResponse.json({ error: 'Birthday cannot be in the future.' }, { status: 400 })
    }

    if (!isValidGender(gender)) {
      return NextResponse.json({ error: 'Please select your gender.' }, { status: 400 })
    }

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile, error } = await admin
      .from('profiles')
      .update({
        birthday,
        gender,
        profile_setup_complete: true,
      })
      .eq('user_id', user.id)
      .select()
      .single()

    if (error) {
      const hint = error.message.includes('profile_setup_complete')
        ? ' Run supabase/migrations/20260813190000_profile_setup_and_app_ratings.sql in Supabase SQL Editor.'
        : ''
      throw new Error(error.message + hint)
    }

    if (profile?.household_id) {
      try {
        await syncHouseholdBirthdayEvents(admin, profile.household_id)
      } catch {
        /* non-blocking */
      }
    }

    return NextResponse.json({ success: true, profile })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save profile'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
