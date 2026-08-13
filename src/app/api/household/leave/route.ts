import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resolveRoleAfterLeave } from '@/lib/roles'

/** POST — current user leaves their household */
export async function POST() {
  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ error: 'You are not in a household.' }, { status: 400 })
    }

    const { data: membership } = await admin
      .from('household_members')
      .select('role')
      .eq('household_id', profile.household_id)
      .eq('user_id', user.id)
      .maybeSingle()

    if (membership?.role === 'owner') {
      const { count } = await admin
        .from('household_members')
        .select('*', { count: 'exact', head: true })
        .eq('household_id', profile.household_id)

      if ((count ?? 0) > 1) {
        return NextResponse.json({
          error: 'Transfer household leadership or remove other members before leaving as the lead parent.',
        }, { status: 400 })
      }
    }

    const roleAfterLeave = resolveRoleAfterLeave(membership?.role)

    await admin.from('household_members').delete().eq('household_id', profile.household_id).eq('user_id', user.id)
    await admin.from('profiles').update({ household_id: null, role: roleAfterLeave }).eq('user_id', user.id)

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to leave household' }, { status: 500 })
  }
}
