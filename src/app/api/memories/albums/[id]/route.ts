import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashAlbumPassword } from '@/lib/memories/albumAuth'
import { assertAlbumAccess, stripAlbumSecrets } from '@/lib/memories/albumAccess'
import { enrichMemories } from '@/lib/memories/memoryEnrich'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import type { UserRole } from '@/types/database'

type RouteContext = { params: Promise<{ id: string }> }

async function canManageAlbum(
  supabase: NonNullable<Awaited<ReturnType<typeof getMemoryAuthContext>>>['supabase'],
  albumId: string,
  userId: string,
  role: UserRole | string
) {
  const { data } = await supabase!.from('memory_albums').select('created_by').eq('id', albumId).maybeSingle()
  if (!data) return false
  return data.created_by === userId || role === 'owner' || role === 'admin'
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, profile, user } = ctx
    const { searchParams } = new URL(request.url)
    const password = searchParams.get('password')

    const { data: album, error } = await supabase
      .from('memory_albums')
      .select('*')
      .eq('id', id)
      .eq('household_id', profile.household_id)
      .maybeSingle()

    if (error) throw error
    if (!album) return NextResponse.json({ error: 'Album not found' }, { status: 404 })

    const access = await assertAlbumAccess(supabase, id, user.id, profile.role, password)
    if (!access.ok) {
      return NextResponse.json(
        { error: access.error, locked: access.locked },
        { status: 403 }
      )
    }

    const { data: items } = await supabase
      .from('memory_album_items')
      .select('memory_id, memory_entries(*)')
      .eq('album_id', id)
      .order('added_at', { ascending: false })

    const entries = (items ?? [])
      .map((i) => i.memory_entries)
      .filter(Boolean) as unknown as import('@/types/database').MemoryEntry[]

    const authorIds = [...new Set(entries.map((e) => e.created_by))]
    const { data: authors } = authorIds.length
      ? await supabase.from('profiles').select('user_id, full_name').in('user_id', authorIds)
      : { data: [] }
    const authorMap = new Map((authors ?? []).map((a) => [a.user_id, a.full_name]))

    const memories = await enrichMemories(supabase, entries, authorMap)

    return NextResponse.json({ album: stripAlbumSecrets(album), memories })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load album' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, user, profile } = ctx

    if (!(await canManageAlbum(supabase, id, user.id, profile.role))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (typeof body.name === 'string') updates.name = body.name.trim()
    if (typeof body.description === 'string') updates.description = body.description.trim() || null
    if (body.visibility) updates.visibility = body.visibility
    if (body.password) updates.password_hash = hashAlbumPassword(id, String(body.password))
    if (body.albumType) updates.album_type = body.albumType
    if (body.year !== undefined) {
      updates.year = body.year ? parseInt(String(body.year), 10) : null
    }

    const admin = createAdminClient()
    const { data: album, error } = await admin
      .from('memory_albums')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw error

    if (Array.isArray(body.memberIds) && body.visibility === 'members') {
      await admin.from('memory_album_access').delete().eq('album_id', id)
      if (body.memberIds.length) {
        await admin.from('memory_album_access').insert(
          body.memberIds.map((userId: string) => ({ album_id: id, user_id: userId }))
        )
      }
    }

    return NextResponse.json({ album: stripAlbumSecrets(album) })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update album' },
      { status: 500 }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, user, profile } = ctx

    if (!(await canManageAlbum(supabase, id, user.id, profile.role))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const admin = createAdminClient()
    await admin.from('memory_album_items').delete().eq('album_id', id)
    await admin.from('memory_album_access').delete().eq('album_id', id)
    await admin.from('memory_albums').delete().eq('id', id)

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete album' },
      { status: 500 }
    )
  }
}
