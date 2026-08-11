import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { resolveJoinRole } from '@/lib/roles'
import { emitHouseholdNotification } from '@/lib/notifications/server'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params
  if (!code) {
    return NextResponse.json({ error: 'Code is required' }, { status: 400 })
  }

  try {
    const cleanCode = decodeURIComponent(code).trim()
    const adminSupabase = createAdminClient()

    const { data: household, error } = await adminSupabase
      .from('households')
      .select('id, name, invite_code, owner_id')
      .ilike('invite_code', cleanCode)
      .maybeSingle()

    if (error || !household) {
      return NextResponse.json({ household: null, error: 'Invalid or expired invite code' }, { status: 404 })
    }

    return NextResponse.json({ household }, { status: 200 })
  } catch (err: unknown) {
    return NextResponse.json({ household: null, error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params
  if (!code) {
    return NextResponse.json({ error: 'Code is required' }, { status: 400 })
  }

  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'You must create a Homey account before accepting an invitation.' }, { status: 401 })
    }

    const cleanCode = decodeURIComponent(code).trim()
    const adminSupabase = createAdminClient()

    const { data: household, error: houseErr } = await adminSupabase
      .from('households')
      .select('*')
      .ilike('invite_code', cleanCode)
      .maybeSingle()

    if (houseErr || !household) {
      return NextResponse.json({ error: 'Invalid or expired invite code' }, { status: 404 })
    }

    const { data: profile } = await adminSupabase
      .from('profiles')
      .select('id, household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found. Please complete account setup first.' }, { status: 400 })
    }

    // Cannot accept invite to your own household (owner)
    if (household.owner_id === profile.id) {
      return NextResponse.json({ error: 'You cannot accept an invitation to your own household.' }, { status: 400 })
    }

    const { data: existingMember } = await adminSupabase
      .from('household_members')
      .select('id, role')
      .eq('household_id', household.id)
      .eq('user_id', user.id)
      .maybeSingle()

    if (existingMember) {
      return NextResponse.json({ error: 'You are already a member of this household.' }, { status: 400 })
    }

    // Block joining if already in a different household
    if (profile.household_id && profile.household_id !== household.id) {
      return NextResponse.json({
        error: 'You are already in a household. Leave your current household before joining another.',
      }, { status: 400 })
    }

    const joinRole = resolveJoinRole(profile.role)

    const { error: memberError } = await adminSupabase
      .from('household_members')
      .upsert({
        household_id: household.id,
        user_id: user.id,
        role: joinRole,
      }, { onConflict: 'household_id,user_id' })

    if (memberError && !memberError.message.includes('unique constraint')) {
      return NextResponse.json({ error: memberError.message }, { status: 500 })
    }

    const { data: updatedProfile } = await adminSupabase
      .from('profiles')
      .update({ household_id: household.id, role: joinRole })
      .eq('user_id', user.id)
      .select('full_name')
      .single()

    try {
      await emitHouseholdNotification({
        householdId: household.id,
        type: 'member.joined',
        actorUserId: user.id,
        actorName: updatedProfile?.full_name || user.email?.split('@')[0] || 'Someone',
        excludeUserIds: [user.id],
      })
    } catch {
      /* non-blocking */
    }

    const { data: members } = await adminSupabase
      .from('profiles')
      .select('*')
      .eq('household_id', household.id)

    return NextResponse.json({
      success: true,
      household,
      updatedProfile,
      members: members || [],
    }, { status: 200 })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to join household' }, { status: 500 })
  }
}
