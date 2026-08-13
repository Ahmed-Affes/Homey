import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import type { MemoryReactionEmoji } from '@/types/database'

type RouteContext = { params: Promise<{ id: string }> }

const VALID: MemoryReactionEmoji[] = ['heart', 'laugh', 'sad', 'wow']

async function loadCounts(admin: ReturnType<typeof createAdminClient>, memoryId: string) {
  const { data: reactions } = await admin
    .from('memory_reactions')
    .select('emoji')
    .eq('memory_id', memoryId)
  const counts: Record<string, number> = {}
  for (const r of reactions ?? []) {
    counts[r.emoji] = (counts[r.emoji] ?? 0) + 1
  }
  return counts
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, user } = ctx

    const { data: reactions, error } = await supabase
      .from('memory_reactions')
      .select('*')
      .eq('memory_id', id)

    if (error) throw error

    const counts: Record<string, number> = {}
    let userReaction: string | null = null
    for (const r of reactions ?? []) {
      counts[r.emoji] = (counts[r.emoji] ?? 0) + 1
      if (r.user_id === user.id) userReaction = r.emoji
    }

    return NextResponse.json({ counts, userReaction, reactions: reactions ?? [] })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load reactions' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const body = await request.json()
    const emoji = body.emoji as MemoryReactionEmoji

    if (!VALID.includes(emoji)) {
      return NextResponse.json({ error: 'Invalid reaction' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: existing } = await admin
      .from('memory_reactions')
      .select('emoji')
      .eq('memory_id', id)
      .eq('user_id', ctx.user.id)
      .maybeSingle()

    if (existing?.emoji === emoji) {
      await admin.from('memory_reactions').delete().eq('memory_id', id).eq('user_id', ctx.user.id)
      const counts = await loadCounts(admin, id)
      return NextResponse.json({ userReaction: null, counts })
    }

    await admin.from('memory_reactions').upsert({
      memory_id: id,
      user_id: ctx.user.id,
      emoji,
    })

    const counts = await loadCounts(admin, id)
    return NextResponse.json({ userReaction: emoji, counts })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to react' },
      { status: 500 }
    )
  }
}
