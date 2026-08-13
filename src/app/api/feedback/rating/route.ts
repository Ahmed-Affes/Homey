import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/** GET — current user's app rating */
export async function GET() {
  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('app_ratings')
      .select('rating, comment, updated_at')
      .eq('user_id', user.id)
      .maybeSingle()

    if (error) {
      const hint = error.message.includes('app_ratings')
        ? ' Run supabase/migrations/20260813190000_profile_setup_and_app_ratings.sql in Supabase SQL Editor.'
        : ''
      throw new Error(error.message + hint)
    }

    return NextResponse.json({ rating: data?.rating ?? null, comment: data?.comment ?? '', updatedAt: data?.updated_at ?? null })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load rating'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

/** POST — submit or update app rating (1–5 stars) */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const rating = Number(body?.rating)
    const comment = typeof body?.comment === 'string' ? body.comment.trim().slice(0, 500) : null

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5.' }, { status: 400 })
    }

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('app_ratings')
      .upsert(
        {
          user_id: user.id,
          rating,
          comment: comment || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      )
      .select('rating, comment, updated_at')
      .single()

    if (error) {
      const hint = error.message.includes('app_ratings')
        ? ' Run supabase/migrations/20260813190000_profile_setup_and_app_ratings.sql in Supabase SQL Editor.'
        : ''
      throw new Error(error.message + hint)
    }

    return NextResponse.json({ success: true, rating: data.rating, comment: data.comment ?? '', updatedAt: data.updated_at })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save rating'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
