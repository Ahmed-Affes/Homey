import { NextResponse } from 'next/server'
import { attachSignedUrls, getMemoryAuthContext } from '@/lib/memories/memoryServer'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile } = ctx
    const { data, error } = await supabase.rpc('get_random_memory', {
      h_id: profile.household_id,
    })

    if (error) throw error
    const entry = data?.[0]
    if (!entry) return NextResponse.json({ error: 'No memories yet' }, { status: 404 })

    const { data: author } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', entry.created_by)
      .maybeSingle()

    const [memory] = await attachSignedUrls(
      supabase,
      [entry],
      new Map([[entry.created_by, author?.full_name ?? null]])
    )

    return NextResponse.json({ memory })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load random memory' },
      { status: 500 }
    )
  }
}
