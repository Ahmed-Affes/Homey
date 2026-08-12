import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { emitHouseholdNotification } from '@/lib/notifications/server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { listId, action } = (await request.json()) as { listId?: string; action?: 'start' | 'stop' }
    if (!listId || !action) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, household_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) return NextResponse.json({ error: 'No household' }, { status: 403 })

    const admin = createAdminClient()
    const { data: list } = await admin
      .from('lists')
      .select('id, title, household_id')
      .eq('id', listId)
      .maybeSingle()

    if (!list || list.household_id !== profile.household_id) {
      return NextResponse.json({ error: 'List not found' }, { status: 404 })
    }

    if (action === 'start') {
      const { error } = await admin
        .from('lists')
        .update({ active_shopper_id: user.id, shopping_started_at: new Date().toISOString() })
        .eq('id', listId)
      if (error) throw error

      await emitHouseholdNotification({
        householdId: profile.household_id,
        type: 'list.shopping_started',
        actorUserId: user.id,
        actorName: profile.full_name || 'Someone',
        excludeUserIds: [user.id],
        metadata: { title: list.title },
        link: `/lists/${listId}`,
      })
    } else {
      await admin
        .from('list_items')
        .update({ claimed_by: null, claimed_at: null })
        .eq('list_id', listId)
        .eq('claimed_by', user.id)

      const { error } = await admin
        .from('lists')
        .update({ active_shopper_id: null, shopping_started_at: null })
        .eq('id', listId)
      if (error) throw error

      await emitHouseholdNotification({
        householdId: profile.household_id,
        type: 'list.shopping_stopped',
        actorUserId: user.id,
        actorName: profile.full_name || 'Someone',
        excludeUserIds: [user.id],
        metadata: { title: list.title },
        link: `/lists/${listId}`,
      })
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Shopping update failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
