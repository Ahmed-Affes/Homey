import type { SupabaseClient } from '@supabase/supabase-js'

export async function favoriteMemoryIdsForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<Set<string>> {
  const { data } = await supabase
    .from('memory_user_favorites')
    .select('memory_id')
    .eq('user_id', userId)
  return new Set((data ?? []).map((r) => r.memory_id))
}

export async function applyUserFavorites<T extends { id: string; is_favorite?: boolean }>(
  supabase: SupabaseClient,
  userId: string,
  entries: T[]
): Promise<(T & { is_favorite: boolean })[]> {
  if (entries.length === 0) return []
  const favIds = await favoriteMemoryIdsForUser(supabase, userId)
  return entries.map((e) => ({ ...e, is_favorite: favIds.has(e.id) }))
}

export async function setUserFavorite(
  supabase: SupabaseClient,
  memoryId: string,
  userId: string,
  favorite: boolean
) {
  if (favorite) {
    await supabase.from('memory_user_favorites').upsert(
      { memory_id: memoryId, user_id: userId },
      { onConflict: 'memory_id,user_id' }
    )
  } else {
    await supabase.from('memory_user_favorites').delete().eq('memory_id', memoryId).eq('user_id', userId)
  }
}
