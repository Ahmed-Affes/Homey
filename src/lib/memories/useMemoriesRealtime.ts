'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

/** Live sync for family album — entries, albums, comments, reactions, tags. */
export function useMemoriesRealtime(
  householdId: string | undefined,
  onChange: () => void
) {
  const supabase = createClient()

  useEffect(() => {
    if (!householdId) return

    const channel = supabase
      .channel(`memories_sync_${householdId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_entries', filter: `household_id=eq.${householdId}` },
        () => { onChange() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_albums', filter: `household_id=eq.${householdId}` },
        () => { onChange() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_album_items' },
        () => { onChange() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_comments' },
        () => { onChange() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_reactions' },
        () => { onChange() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_person_tags' },
        () => { onChange() }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId, supabase, onChange])
}

/** Realtime for a single memory's social panel (comments + reactions). */
export function useMemorySocialRealtime(memoryId: string | undefined, onChange: () => void) {
  const supabase = createClient()

  useEffect(() => {
    if (!memoryId) return

    const channel = supabase
      .channel(`memory_social_${memoryId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_comments', filter: `memory_id=eq.${memoryId}` },
        () => { onChange() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_reactions', filter: `memory_id=eq.${memoryId}` },
        () => { onChange() }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [memoryId, supabase, onChange])
}
