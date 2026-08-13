import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile } = ctx

    const { data, error } = await supabase
      .from('memory_entries')
      .select('id, title, memory_date, content_hash, storage_path')
      .eq('household_id', profile.household_id)
      .not('content_hash', 'is', null)

    if (error) throw error

    const byHash = new Map<string, typeof data>()
    for (const row of data ?? []) {
      if (!row.content_hash) continue
      if (!byHash.has(row.content_hash)) byHash.set(row.content_hash, [])
      byHash.get(row.content_hash)!.push(row)
    }

    const duplicates = [...byHash.entries()]
      .filter(([, rows]) => rows.length > 1)
      .map(([hash, rows]) => ({ content_hash: hash, memories: rows }))

    return NextResponse.json({ duplicates, count: duplicates.length })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to detect duplicates' },
      { status: 500 }
    )
  }
}
