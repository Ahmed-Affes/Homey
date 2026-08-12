import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { wishId, remove } = (await request.json()) as { wishId?: string; remove?: boolean }
    if (!wishId) return NextResponse.json({ error: 'Missing wishId' }, { status: 400 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('household_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ error: 'No household' }, { status: 403 })
    }

    const { data: wish } = await supabase
      .from('meal_wishes')
      .select('id, household_id')
      .eq('id', wishId)
      .maybeSingle()

    if (!wish || wish.household_id !== profile.household_id) {
      return NextResponse.json({ error: 'Wish not found' }, { status: 404 })
    }

    const admin = createAdminClient()

    if (remove) {
      const { error } = await admin
        .from('meal_wish_votes')
        .delete()
        .eq('wish_id', wishId)
        .eq('user_id', user.id)
      if (error) throw error
    } else {
      const { error } = await admin.from('meal_wish_votes').upsert(
        { wish_id: wishId, user_id: user.id },
        { onConflict: 'wish_id,user_id' }
      )
      if (error) throw error
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update vote'
    const needsMigration =
      message.includes('meal_wish_votes') ||
      message.includes('schema cache') ||
      message.includes('does not exist')
    return NextResponse.json(
      {
        error: message,
        hint: needsMigration ? 'Run supabase/migrations/20260812260000_meal_wish_votes.sql in Supabase' : undefined,
      },
      { status: 500 }
    )
  }
}
