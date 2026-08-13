import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile } = ctx
    const hid = profile.household_id

    const [totalRes, favRes, photoRes, videoRes, audioRes, oldestRes, newestRes] = await Promise.all([
      supabase.from('memory_entries').select('*', { count: 'exact', head: true }).eq('household_id', hid),
      supabase.from('memory_entries').select('*', { count: 'exact', head: true }).eq('household_id', hid).eq('is_favorite', true),
      supabase.from('memory_entries').select('*', { count: 'exact', head: true }).eq('household_id', hid).eq('media_type', 'photo'),
      supabase.from('memory_entries').select('*', { count: 'exact', head: true }).eq('household_id', hid).eq('media_type', 'video'),
      supabase.from('memory_entries').select('*', { count: 'exact', head: true }).eq('household_id', hid).eq('media_type', 'audio'),
      supabase.from('memory_entries').select('memory_date').eq('household_id', hid).order('memory_date', { ascending: true }).limit(1).maybeSingle(),
      supabase.from('memory_entries').select('memory_date').eq('household_id', hid).order('memory_date', { ascending: false }).limit(1).maybeSingle(),
    ])

    const oldestYear = oldestRes.data?.memory_date
      ? new Date(oldestRes.data.memory_date).getFullYear()
      : null
    const newestYear = newestRes.data?.memory_date
      ? new Date(newestRes.data.memory_date).getFullYear()
      : null

    return NextResponse.json({
      total: totalRes.count ?? 0,
      favorites: favRes.count ?? 0,
      photos: photoRes.count ?? 0,
      videos: videoRes.count ?? 0,
      audio: audioRes.count ?? 0,
      oldestYear,
      newestYear,
      yearSpan: oldestYear && newestYear ? newestYear - oldestYear + 1 : 0,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load album stats' },
      { status: 500 }
    )
  }
}
