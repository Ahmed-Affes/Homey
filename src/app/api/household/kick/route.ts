import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canRemoveMembers, canRemoveTargetMember, resolveRoleAfterLeave } from '@/lib/roles'
import { emitHouseholdNotification } from '@/lib/notifications/server'
import type { UserRole } from '@/types/database'

/** POST — owner/admin removes a member from the household */
export async function POST(request: Request) {
  try {
    const { userId } = await request.json()
    if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 })

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    if (userId === user.id) {
      return NextResponse.json({ error: 'Use leave household to remove yourself.' }, { status: 400 })
    }

    const admin = createAdminClient()

    const { data: actorProfile } = await admin
      .from('profiles')
      .select('household_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!actorProfile?.household_id) {
      return NextResponse.json({ error: 'You are not in a household.' }, { status: 400 })
    }

    const { data: actorMembership } = await admin
      .from('household_members')
      .select('role')
      .eq('household_id', actorProfile.household_id)
      .eq('user_id', user.id)
      .maybeSingle()

    const actorRole = (actorMembership?.role ?? 'member') as UserRole

    if (!canRemoveMembers(actorRole)) {
      return NextResponse.json({ error: 'Only owners or parents/admins can remove members.' }, { status: 403 })
    }

    const { data: targetMembership } = await admin
      .from('household_members')
      .select('role')
      .eq('household_id', actorProfile.household_id)
      .eq('user_id', userId)
      .maybeSingle()

    if (!targetMembership) {
      return NextResponse.json({ error: 'Member not found in your household.' }, { status: 404 })
    }

    const targetRole = targetMembership.role as UserRole

    if (!canRemoveTargetMember(actorRole, targetRole)) {
      if (targetRole === 'owner') {
        return NextResponse.json({ error: 'Cannot remove the household owner.' }, { status: 400 })
      }
      return NextResponse.json({ error: 'Only the owner can remove parents/admins.' }, { status: 403 })
    }

    const { data: targetProfile } = await admin
      .from('profiles')
      .select('full_name')
      .eq('user_id', userId)
      .maybeSingle()

    await admin
      .from('household_members')
      .delete()
      .eq('household_id', actorProfile.household_id)
      .eq('user_id', userId)

    const roleAfterKick = resolveRoleAfterLeave(targetRole)

    await admin
      .from('profiles')
      .update({ household_id: null, role: roleAfterKick })
      .eq('user_id', userId)

    const { data: members } = await admin
      .from('profiles')
      .select('*')
      .eq('household_id', actorProfile.household_id)

    const { data: actorFull } = await admin
      .from('profiles')
      .select('full_name')
      .eq('user_id', user.id)
      .maybeSingle()

    try {
      await emitHouseholdNotification({
        householdId: actorProfile.household_id,
        type: 'member.removed',
        actorUserId: user.id,
        actorName: actorFull?.full_name || 'Someone',
        targetUserIds: [userId],
        metadata: { name: targetProfile?.full_name || 'Member' },
      })
      await emitHouseholdNotification({
        householdId: actorProfile.household_id,
        type: 'member.removed',
        actorUserId: user.id,
        actorName: actorFull?.full_name || 'Someone',
        excludeUserIds: [userId],
        metadata: { name: targetProfile?.full_name || 'Member' },
      })
    } catch {
      /* non-blocking */
    }

    return NextResponse.json({ success: true, members: members || [] })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to remove member' }, { status: 500 })
  }
}
