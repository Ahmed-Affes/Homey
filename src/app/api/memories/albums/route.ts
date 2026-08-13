import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { filterVisibleAlbums, stripAlbumSecrets } from '@/lib/memories/albumAccess'
import { hashAlbumPassword } from '@/lib/memories/albumAuth'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import type { MemoryAlbumType, MemoryAlbumVisibility } from '@/types/database'

export async function GET() {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile, user } = ctx
    const { data: albums, error } = await supabase
      .from('memory_albums')
      .select('*')
      .eq('household_id', profile.household_id)
      .order('created_at', { ascending: false })

    if (error) throw error

    const visible = await filterVisibleAlbums(supabase, albums ?? [], user.id, profile.role)

    const albumIds = visible.map((a) => a.id)
    const counts = new Map<string, number>()
    if (albumIds.length) {
      const { data: items } = await supabase
        .from('memory_album_items')
        .select('album_id')
        .in('album_id', albumIds)
      for (const row of items ?? []) {
        counts.set(row.album_id, (counts.get(row.album_id) ?? 0) + 1)
      }
    }

    return NextResponse.json({
      albums: visible.map((a) => ({
        ...stripAlbumSecrets(a),
        item_count: counts.get(a.id) ?? 0,
      })),
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load albums' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = await request.json()
    const name = String(body.name || '').trim()
    if (!name) return NextResponse.json({ error: 'Album name is required' }, { status: 400 })

    const albumType = (['event', 'year', 'person', 'milestone', 'auto'].includes(body.albumType)
      ? body.albumType
      : 'event') as MemoryAlbumType
    const visibility = (['household', 'members', 'password'].includes(body.visibility)
      ? body.visibility
      : 'household') as MemoryAlbumVisibility

    const admin = createAdminClient()
    const albumId = randomUUID()

    let passwordHash: string | null = null
    if (visibility === 'password' && body.password) {
      passwordHash = hashAlbumPassword(albumId, String(body.password))
    }

    const { data: album, error } = await admin
      .from('memory_albums')
      .insert({
        id: albumId,
        household_id: ctx.profile.household_id,
        created_by: ctx.user.id,
        name,
        description: body.description?.trim() || null,
        album_type: albumType,
        year: body.year ? parseInt(String(body.year), 10) : null,
        person_user_id: body.personUserId || null,
        visibility,
        password_hash: passwordHash,
        is_milestone: !!body.isMilestone,
        milestone_key: body.milestoneKey || null,
      })
      .select('*')
      .single()

    if (error) throw error

    const memberIds: string[] = Array.isArray(body.memberIds) ? body.memberIds : []
    if (visibility === 'members' && memberIds.length) {
      await admin.from('memory_album_access').insert(
        memberIds.map((userId: string) => ({ album_id: album.id, user_id: userId }))
      )
    }

    return NextResponse.json({ album: { ...stripAlbumSecrets(album), item_count: 0 } })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create album' },
      { status: 500 }
    )
  }
}
