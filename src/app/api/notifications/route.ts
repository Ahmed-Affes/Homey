import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const DEFAULT_LIMIT = 25
const MAX_LIMIT = 50

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const limit = Math.min(
    Math.max(parseInt(searchParams.get('limit') || String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT, 1),
    MAX_LIMIT
  )
  const cursor = searchParams.get('cursor')
  const filter = searchParams.get('filter') === 'unread' ? 'unread' : 'all'

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit + 1)

  if (filter === 'unread') {
    query = query.eq('is_read', false)
  }

  if (cursor) {
    query = query.lt('created_at', cursor)
  }

  const [{ data, error }, { count: unreadTotal, error: countErr }] = await Promise.all([
    query,
    supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false),
  ])

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (countErr) return NextResponse.json({ error: countErr.message }, { status: 500 })

  const rows = data ?? []
  const hasMore = rows.length > limit
  const notifications = hasMore ? rows.slice(0, limit) : rows
  const nextCursor = hasMore ? notifications[notifications.length - 1]?.created_at ?? null : null

  return NextResponse.json({
    notifications,
    unread: unreadTotal ?? 0,
    hasMore,
    nextCursor,
  })
}

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

  const body = await request.json()
  const markAll = body?.markAll === true
  const ids = body?.ids as string[] | undefined

  if (markAll) {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  if (ids?.length) {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .in('id', ids)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
