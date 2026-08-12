import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canPlanWishFromStats, wishVoteStats } from '@/lib/meals/wishVoteProgress'
import type { Profile } from '@/types/database'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = (await request.json()) as {
      wishId?: string
      mealDate?: string
      assignChef?: boolean
    }

    if (!body.wishId || !body.mealDate) {
      return NextResponse.json({ error: 'Missing wishId or mealDate' }, { status: 400 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ error: 'No household' }, { status: 403 })
    }

    const admin = createAdminClient()

    const { data: wish, error: wishError } = await admin
      .from('meal_wishes')
      .select('*')
      .eq('id', body.wishId)
      .maybeSingle()

    if (wishError) throw wishError
    if (!wish || wish.household_id !== profile.household_id) {
      return NextResponse.json({ error: 'Wish not found' }, { status: 404 })
    }

    const { data: members } = await admin
      .from('profiles')
      .select('user_id, full_name, household_id, role, avatar_url')
      .eq('household_id', profile.household_id)

    const { data: votes } = await admin
      .from('meal_wish_votes')
      .select('wish_id, user_id')
      .eq('wish_id', wish.id)

    const stats = wishVoteStats(wish.id, votes ?? [], (members ?? []) as Profile[], user.id)

    if (!canPlanWishFromStats(stats)) {
      return NextResponse.json({ error: 'Not enough votes to plan this wish yet' }, { status: 400 })
    }

    const offeringToCook =
      (wish as { offering_to_cook?: boolean }).offering_to_cook === true || body.assignChef === true
    const chefId = offeringToCook ? wish.user_id : null

    const payload = {
      household_id: wish.household_id,
      meal_date: body.mealDate,
      meal_type: wish.meal_type,
      dish_name: wish.wish_text.trim(),
      notes: null,
      chef_id: chefId,
      requested_by: wish.user_id,
      status: 'planned' as const,
      ingredients: [],
      created_by: user.id,
    }

    const { data: plan, error: planError } = await admin
      .from('meal_plans')
      .upsert(payload, { onConflict: 'household_id,meal_date,meal_type' })
      .select('id, chef_id')
      .single()

    if (planError) throw planError

    await admin.from('meal_wishes').delete().eq('id', wish.id)

    return NextResponse.json({
      ok: true,
      planId: plan?.id,
      chefId: plan?.chef_id ?? chefId,
      offeringToCook,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to plan meal'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
