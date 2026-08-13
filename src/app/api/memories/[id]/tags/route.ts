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

    const { data: tags, error } = await supabase
      .from('memory_person_tags')
      .select('memory_id, user_id, tagged_by, created_at')
      .eq('memory_id', id)

    if (error) throw error

    const userIds = [...new Set((tags ?? []).map((t) => t.user_id))]
    const { data: profiles } = userIds.length
      ? await supabase.from('profiles').select('user_id, full_name').in('user_id', userIds)
      : { data: [] }
    const nameMap = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]))

    return NextResponse.json({
      tags: (tags ?? []).map((t) => ({
        ...t,
        user_name: nameMap.get(t.user_id) ?? null,
      })),
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load tags' },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const body = await request.json()
    const userIds: string[] = Array.isArray(body.userIds) ? body.userIds : []

    const admin = createAdminClient()
    await admin.from('memory_person_tags').delete().eq('memory_id', id)

    if (userIds.length) {
      await admin.from('memory_person_tags').insert(
        userIds.map((userId) => ({
          memory_id: id,
          user_id: userId,
          tagged_by: ctx.user.id,
        }))
      )
    }

    return NextResponse.json({ success: true, userIds })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update tags' },
      { status: 500 }
    )
  }
}
