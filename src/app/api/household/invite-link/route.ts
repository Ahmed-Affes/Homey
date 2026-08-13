import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canManageHousehold } from '@/lib/roles'
import { generateInviteToken, isInviteRole, type InviteRole } from '@/lib/invites'

/** POST — get or create a role-locked invite link (parents only) */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const role = body?.role as string

    if (!isInviteRole(role)) {
      return NextResponse.json({ error: 'Invalid invite role.' }, { status: 400 })
    }

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ error: 'You must belong to a household.' }, { status: 400 })
    }

    if (!canManageHousehold(profile.role)) {
      return NextResponse.json({ error: 'Only parents can create invite links.' }, { status: 403 })
    }

    const { data: existing } = await admin
      .from('household_invite_tokens')
      .select('token, role')
      .eq('household_id', profile.household_id)
      .eq('role', role)
      .maybeSingle()

    let token = existing?.token
    if (!token) {
      token = generateInviteToken()
      const { error } = await admin.from('household_invite_tokens').insert({
        household_id: profile.household_id,
        token,
        role: role as InviteRole,
        created_by: user.id,
      })
      if (error) {
        if (error.message.includes('household_invite_tokens')) {
          throw new Error(
            error.message + ' Run supabase/migrations/20260813200000_household_invite_tokens.sql in Supabase SQL Editor.'
          )
        }
        throw error
      }
    }

    return NextResponse.json({ token, role })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create invite link'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
