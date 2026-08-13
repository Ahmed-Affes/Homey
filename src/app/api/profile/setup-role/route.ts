import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SignupRole } from '@/lib/roles'
import { resolveInviteByCode } from '@/lib/invitesServer'

/** POST — assign role after OAuth: Parent by default, or role locked to invite token */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const inviteToken = typeof body?.inviteToken === 'string' ? body.inviteToken.trim() : ''

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()

    let role: SignupRole = 'admin'

    if (inviteToken) {
      const resolved = await resolveInviteByCode(admin, inviteToken)
      if (!resolved) {
        return NextResponse.json({ error: 'Invalid or expired invite link.' }, { status: 400 })
      }
      role = resolved.inviteRole
    }

    const fullName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      'Member'

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id, household_id, full_name, role_setup_complete')
      .eq('user_id', user.id)
      .maybeSingle()

    const existing = existingProfile

    if (existing?.role_setup_complete === true) {
      return NextResponse.json({ error: 'Your role is already set and cannot be changed here.' }, { status: 403 })
    }

    const profilePayload: Record<string, unknown> = {
      user_id: user.id,
      full_name: existing?.full_name || fullName,
      avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
      role,
      role_setup_complete: true,
    }

    let profile
    if (existing) {
      const { data, error } = await admin
        .from('profiles')
        .update({ role, role_setup_complete: true })
        .eq('user_id', user.id)
        .select()
        .single()

      if (error) {
        if (error.message.includes('role_setup_complete')) {
          const { data: fallback, error: fallbackErr } = await admin
            .from('profiles')
            .update({ role })
            .eq('user_id', user.id)
            .select()
            .single()
          if (fallbackErr) throw fallbackErr
          profile = fallback
        } else {
          throw error
        }
      } else {
        profile = data
      }
    } else {
      const { data, error } = await admin
        .from('profiles')
        .insert(profilePayload)
        .select()
        .single()
      if (error) throw error
      profile = data
    }

    if (profile?.household_id) {
      await admin
        .from('household_members')
        .update({ role })
        .eq('household_id', profile.household_id)
        .eq('user_id', user.id)
    }

    await serverSupabase.auth.updateUser({
      data: { role, role_setup_complete: true, full_name: profile?.full_name || fullName },
    })

    return NextResponse.json({ success: true, profile })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save your role'
    const hint = message.includes('role_setup_complete')
      ? ' Run supabase/migrations/20260811124500_role_setup_complete.sql in Supabase SQL Editor.'
      : ''
    return NextResponse.json({ error: message + hint }, { status: 500 })
  }
}
