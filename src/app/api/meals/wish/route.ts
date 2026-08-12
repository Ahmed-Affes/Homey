import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const MEAL_TYPES = new Set(['breakfast', 'lunch', 'dinner', 'snack'])

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = (await request.json()) as {
      wishText?: string
      wishPitch?: string
      mealType?: string
      wishDate?: string
      offeringToCook?: boolean
    }

    const wishText = body.wishText?.trim()
    if (!wishText) return NextResponse.json({ error: 'Wish text is required' }, { status: 400 })

    const mealType = body.mealType && MEAL_TYPES.has(body.mealType) ? body.mealType : 'dinner'

    const { data: profile } = await supabase
      .from('profiles')
      .select('household_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ error: 'No household' }, { status: 403 })
    }

    const admin = createAdminClient()
    const baseRow = {
      household_id: profile.household_id,
      user_id: user.id,
      wish_date: body.wishDate ?? null,
      meal_type: mealType,
      wish_text: wishText,
    }

    let { data, error } = await admin
      .from('meal_wishes')
      .insert({
        ...baseRow,
        chef_pitch: body.wishPitch?.trim() || null,
        offering_to_cook: body.offeringToCook === true,
      })
      .select('id')
      .single()

    if (error && (error.message.includes('chef_pitch') || error.message.includes('offering_to_cook'))) {
      ;({ data, error } = await admin.from('meal_wishes').insert(baseRow).select('id').single())
    }

    if (error) throw error

    return NextResponse.json({
      ok: true,
      id: data?.id,
      offeringToCook: body.offeringToCook === true,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add wish'
    const needsMigration =
      message.includes('meal_wishes') ||
      message.includes('schema cache') ||
      message.includes('does not exist')
    return NextResponse.json(
      {
        error: message,
        hint: needsMigration ? 'Run supabase/migrations/20260812250000_meal_plans.sql in Supabase' : undefined,
      },
      { status: 500 }
    )
  }
}
