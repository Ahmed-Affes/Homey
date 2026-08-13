import { NextResponse } from 'next/server'
import { enrichMemories } from '@/lib/memories/memoryEnrich'
import { favoriteMemoryIdsForUser, applyUserFavorites } from '@/lib/memories/memoryFavorites'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile, user } = ctx

    const { data: members } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .eq('household_id', profile.household_id)

    const shelves: {
      userId: string
      name: string
      isMe: boolean
      total: number
      memories: Awaited<ReturnType<typeof enrichMemories>>
    }[] = []

    for (const member of members ?? []) {
      const favIds = [...(await favoriteMemoryIdsForUser(supabase, member.user_id))]
      if (favIds.length === 0) continue

      const { data: entries } = await supabase
        .from('memory_entries')
        .select('*')
        .eq('household_id', profile.household_id)
        .in('id', favIds)
        .order('memory_date', { ascending: false })
        .limit(6)

      if (!entries?.length) continue

      const authorIds = [...new Set(entries.map((e) => e.created_by))]
      const { data: authors } = authorIds.length
        ? await supabase.from('profiles').select('user_id, full_name').in('user_id', authorIds)
        : { data: [] }
      const authorMap = new Map((authors ?? []).map((a) => [a.user_id, a.full_name]))

      const enriched = await enrichMemories(supabase, entries, authorMap)
      const memories = await applyUserFavorites(supabase, user.id, enriched)

      shelves.push({
        userId: member.user_id,
        name: member.full_name?.split(' ')[0] || 'Member',
        isMe: member.user_id === user.id,
        total: favIds.length,
        memories,
      })
    }

    shelves.sort((a, b) => {
      if (a.isMe !== b.isMe) return a.isMe ? -1 : 1
      return b.total - a.total
    })

    return NextResponse.json({ shelves })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load favorites' },
      { status: 500 }
    )
  }
}
