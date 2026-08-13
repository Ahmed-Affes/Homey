import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile } = ctx
    const { data, error } = await supabase.rpc('get_memory_date_clusters', {
      h_id: profile.household_id,
    })

    if (error) throw error
    return NextResponse.json({ clusters: data ?? [] })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load clusters' },
      { status: 500 }
    )
  }
}
