import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import { attachSignedUrls } from '@/lib/memories/memoryServer'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile } = ctx

    const { data, error } = await supabase
      .from('memory_entries')
      .select('id, title, memory_date, latitude, longitude, location_name, media_type, storage_path, household_id, created_by, caption, story, is_favorite, content_hash, search_tags, created_at, updated_at')
      .eq('household_id', profile.household_id)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .order('memory_date', { ascending: false })
      .limit(200)

    if (error) throw error

    const withUrls = await attachSignedUrls(supabase, data ?? [], new Map())

    return NextResponse.json({
      locations: withUrls.map((m) => ({
        id: m.id,
        title: m.title,
        memory_date: m.memory_date,
        latitude: m.latitude,
        longitude: m.longitude,
        location_name: m.location_name,
        media_type: m.media_type,
        media_url: m.media_url,
      })),
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load locations' },
      { status: 500 }
    )
  }
}
