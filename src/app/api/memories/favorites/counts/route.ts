import { NextResponse } from 'next/server'
import { favoriteMemoryIdsForUser } from '@/lib/memories/memoryFavorites'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

/** Lightweight counts for library rail pills — no photo payloads */
export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile, user } = ctx

    const { data: members } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .eq('household_id', profile.household_id)

    const shelves: { userId: string; name: string; isMe: boolean; total: number }[] = []

    for (const member of members ?? []) {
      const total = (await favoriteMemoryIdsForUser(supabase, member.user_id)).size
      if (total === 0) continue
      shelves.push({
        userId: member.user_id,
        name: member.full_name?.split(' ')[0] || 'Member',
        isMe: member.user_id === user.id,
        total,
      })
    }

    shelves.sort((a, b) => {
      if (a.isMe !== b.isMe) return a.isMe ? -1 : 1
      return b.total - a.total
    })

    return NextResponse.json({ shelves })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load favorite counts' },
      { status: 500 }
    )
  }
}
