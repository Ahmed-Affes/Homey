import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isOwnerOrAdmin } from '@/lib/roles'
import type { UserRole } from '@/types/database'

type RoleChange = 'self_upgrade' | 'promote'

/** POST — child → adult (self) or owner/admin promotes a child */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const targetUserId = body?.userId as string | undefined
    const mode = (body?.mode as RoleChange) || 'self_upgrade'

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()
    const subjectUserId = mode === 'promote' ? targetUserId : user.id

    if (!subjectUserId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    const { data: actorProfile } = await admin
      .from('profiles')
      .select('household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    const { data: targetProfile } = await admin
      .from('profiles')
      .select('id, household_id, role, full_name')
      .eq('user_id', subjectUserId)
      .maybeSingle()

    if (!targetProfile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    if (targetProfile.role !== 'child') {
      return NextResponse.json({ error: 'Only child/teen accounts can be upgraded to adult.' }, { status: 400 })
    }

    if (mode === 'promote') {
      if (!isOwnerOrAdmin(actorProfile?.role)) {
        return NextResponse.json({ error: 'Only owners or parents/admins can upgrade a child.' }, { status: 403 })
      }
      if (targetProfile.household_id !== actorProfile?.household_id) {
        return NextResponse.json({ error: 'Member is not in your household.' }, { status: 403 })
      }
    } else if (subjectUserId !== user.id) {
      return NextResponse.json({ error: 'You can only upgrade your own account.' }, { status: 403 })
    }

    const newRole: UserRole = 'member'

    const { data: updated, error: profileError } = await admin
      .from('profiles')
      .update({ role: newRole })
      .eq('user_id', subjectUserId)
      .select()
      .single()

    if (profileError) throw profileError

    if (targetProfile.household_id) {
      await admin
        .from('household_members')
        .update({ role: newRole })
        .eq('household_id', targetProfile.household_id)
        .eq('user_id', subjectUserId)
    }

    if (subjectUserId === user.id) {
      await serverSupabase.auth.updateUser({ data: { role: newRole } })
    }

    let members = null
    if (targetProfile.household_id) {
      const { data } = await admin
        .from('profiles')
        .select('*')
        .eq('household_id', targetProfile.household_id)
      members = data || []
    }

    return NextResponse.json({
      success: true,
      profile: updated,
      members,
      message: `${targetProfile.full_name || 'Member'} is now an adult member.`,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to upgrade role' },
      { status: 500 }
    )
  }
}
