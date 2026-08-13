import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

type RouteContext = { params: Promise<{ id: string }> }

export async function POST(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id: albumId } = await context.params
    const body = await request.json()
    const memoryIds: string[] = Array.isArray(body.memoryIds) ? body.memoryIds : body.memoryId ? [body.memoryId] : []
    const action = body.action === 'move' ? 'move' : 'copy'
    const fromAlbumId = body.fromAlbumId as string | undefined

    if (memoryIds.length === 0) {
      return NextResponse.json({ error: 'No memories specified' }, { status: 400 })
    }

    const { supabase, user, profile } = ctx

    const { data: album } = await supabase
      .from('memory_albums')
      .select('id')
      .eq('id', albumId)
      .eq('household_id', profile.household_id)
      .maybeSingle()

    if (!album) return NextResponse.json({ error: 'Album not found' }, { status: 404 })

    const { data: memories } = await supabase
      .from('memory_entries')
      .select('id')
      .eq('household_id', profile.household_id)
      .in('id', memoryIds)

    const validIds = (memories ?? []).map((m) => m.id)
    if (validIds.length === 0) {
      return NextResponse.json({ error: 'No valid memories' }, { status: 400 })
    }

    const admin = createAdminClient()
    const rows = validIds.map((memoryId) => ({
      album_id: albumId,
      memory_id: memoryId,
      added_by: user.id,
    }))

    await admin.from('memory_album_items').upsert(rows, { onConflict: 'album_id,memory_id', ignoreDuplicates: true })

    if (action === 'move' && fromAlbumId) {
      await admin
        .from('memory_album_items')
        .delete()
        .eq('album_id', fromAlbumId)
        .in('memory_id', validIds)
    }

    return NextResponse.json({ success: true, count: validIds.length })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update album items' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id: albumId } = await context.params
    const { searchParams } = new URL(request.url)
    const memoryId = searchParams.get('memoryId')
    if (!memoryId) return NextResponse.json({ error: 'memoryId required' }, { status: 400 })

    const admin = createAdminClient()
    await admin.from('memory_album_items').delete().eq('album_id', albumId).eq('memory_id', memoryId)

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to remove from album' },
      { status: 500 }
    )
  }
}
