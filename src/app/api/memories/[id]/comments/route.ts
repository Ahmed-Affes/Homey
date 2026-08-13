import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase } = ctx

    const { data: comments, error } = await supabase
      .from('memory_comments')
      .select('*')
      .eq('memory_id', id)
      .order('created_at', { ascending: true })

    if (error) throw error

    const userIds = [...new Set((comments ?? []).map((c) => c.user_id))]
    const { data: profiles } = userIds.length
      ? await supabase.from('profiles').select('user_id, full_name').in('user_id', userIds)
      : { data: [] }
    const nameMap = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]))

    return NextResponse.json({
      comments: (comments ?? []).map((c) => ({
        ...c,
        author_name: nameMap.get(c.user_id) ?? null,
      })),
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load comments' },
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
    const text = String(body.body || '').trim()
    if (!text) return NextResponse.json({ error: 'Comment cannot be empty' }, { status: 400 })

    const admin = createAdminClient()
    const { data: comment, error } = await admin
      .from('memory_comments')
      .insert({
        memory_id: id,
        user_id: ctx.user.id,
        body: text.slice(0, 2000),
      })
      .select('*')
      .single()

    if (error) throw error

    return NextResponse.json({
      comment: { ...comment, author_name: ctx.profile.full_name },
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to add comment' },
      { status: 500 }
    )
  }
}
