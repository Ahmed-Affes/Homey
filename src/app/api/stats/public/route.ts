import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

/** GET — public marketing stats (bypasses RLS for accurate counts) */
export async function GET() {
  try {
    const admin = createAdminClient()

    const [{ count: households }, { count: members }, { count: chores }, { count: lists }, { data: ratings }] =
      await Promise.all([
        admin.from('households').select('*', { count: 'exact', head: true }),
        admin.from('profiles').select('*', { count: 'exact', head: true }),
        admin.from('tasks').select('*', { count: 'exact', head: true }).in('status', ['completed', 'approved']),
        admin.from('lists').select('*', { count: 'exact', head: true }),
        admin.from('app_ratings').select('rating'),
      ])

    const ratingRows = ratings ?? []
    const ratingCount = ratingRows.length
    const avgRating =
      ratingCount > 0
        ? Math.round((ratingRows.reduce((sum, row) => sum + row.rating, 0) / ratingCount) * 10) / 10
        : null

    return NextResponse.json({
      households: households ?? 0,
      members: members ?? 0,
      choresCompleted: chores ?? 0,
      listsCount: lists ?? 0,
      avgRating,
      ratingCount,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load stats'
    return NextResponse.json({ error: message, households: null, avgRating: null, ratingCount: 0 }, { status: 500 })
  }
}
