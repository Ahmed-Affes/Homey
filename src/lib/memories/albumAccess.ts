import type { SupabaseClient } from '@supabase/supabase-js'
import { verifyAlbumPassword } from '@/lib/memories/albumAuth'
import type { MemoryAlbum, UserRole } from '@/types/database'

export type AlbumAccessResult =
  | { ok: true }
  | { ok: false; locked?: boolean; forbidden?: boolean; error: string }

export async function assertAlbumAccess(
  supabase: SupabaseClient,
  albumId: string,
  userId: string,
  role: UserRole | string,
  password?: string | null
): Promise<AlbumAccessResult> {
  const { data: album, error } = await supabase
    .from('memory_albums')
    .select('id, created_by, visibility, password_hash')
    .eq('id', albumId)
    .maybeSingle()

  if (error || !album) return { ok: false, error: 'Album not found' }

  const isManager = album.created_by === userId || role === 'owner' || role === 'admin'
  if (isManager) return { ok: true }

  if (album.visibility === 'household') return { ok: true }

  if (album.visibility === 'members') {
    const { data: access } = await supabase
      .from('memory_album_access')
      .select('user_id')
      .eq('album_id', albumId)
      .eq('user_id', userId)
      .maybeSingle()
    if (access) return { ok: true }
    return { ok: false, forbidden: true, error: 'You do not have access to this album' }
  }

  if (album.visibility === 'password') {
    if (password && verifyAlbumPassword(album.id, password, album.password_hash)) {
      return { ok: true }
    }
    return { ok: false, locked: true, error: 'Password required' }
  }

  return { ok: false, forbidden: true, error: 'Access denied' }
}

export function stripAlbumSecrets(album: MemoryAlbum & { password_hash?: string | null }) {
  const { password_hash: _, ...rest } = album
  return {
    ...rest,
    requires_password: album.visibility === 'password',
  }
}

export async function filterVisibleAlbums(
  supabase: SupabaseClient,
  albums: (MemoryAlbum & { password_hash?: string | null })[],
  userId: string,
  role: UserRole | string
) {
  const memberAlbumIds = albums.filter((a) => a.visibility === 'members').map((a) => a.id)
  let allowedMemberIds = new Set<string>()

  if (memberAlbumIds.length) {
    const { data: accessRows } = await supabase
      .from('memory_album_access')
      .select('album_id')
      .eq('user_id', userId)
      .in('album_id', memberAlbumIds)
    allowedMemberIds = new Set((accessRows ?? []).map((r) => r.album_id))
  }

  return albums.filter((album) => {
    if (album.created_by === userId || role === 'owner' || role === 'admin') return true
    if (album.visibility === 'household' || album.visibility === 'password') return true
    if (album.visibility === 'members') return allowedMemberIds.has(album.id)
    return false
  })
}
