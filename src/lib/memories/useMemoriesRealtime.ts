'use client'

import { useEffect, useRef } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

type Row = Record<string, unknown>

function debounce<T extends (...args: never[]) => void>(fn: T, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}

/** Patch memory feed only — no full-page spinner. */
export function useMemoriesEntriesRealtime(
  householdId: string | undefined,
  handlers: {
    onInsert?: (id: string) => void
    onUpdate?: (id: string) => void
    onDelete?: (id: string) => void
  }
) {
  const supabase = createClient()
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  useEffect(() => {
    if (!householdId) return

    const channel = supabase
      .channel(`memories_entries_${householdId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'memory_entries', filter: `household_id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Row>) => {
          const id = String((payload.new as Row)?.id ?? '')
          if (id) handlersRef.current.onInsert?.(id)
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'memory_entries', filter: `household_id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Row>) => {
          const id = String((payload.new as Row)?.id ?? '')
          if (id) handlersRef.current.onUpdate?.(id)
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'memory_entries', filter: `household_id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Row>) => {
          const id = String((payload.old as Row)?.id ?? '')
          if (id) handlersRef.current.onDelete?.(id)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId, supabase])
}

/** Incremental album list sync — add/update/remove without reloading the page. */
export function useAlbumsRealtime(
  householdId: string | undefined,
  handlers: {
    onAlbumChange?: (payload: RealtimePostgresChangesPayload<Row>) => void
    onItemsChange?: () => void
  }
) {
  const supabase = createClient()
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  useEffect(() => {
    if (!householdId) return

    const debouncedItems = debounce(() => handlersRef.current.onItemsChange?.(), 400)

    const channel = supabase
      .channel(`memory_albums_${householdId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_albums', filter: `household_id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Row>) => {
          handlersRef.current.onAlbumChange?.(payload)
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_album_items' },
        () => { debouncedItems() }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId, supabase])
}

/** Realtime for a single memory's social panel (comments + reactions). */
export function useMemorySocialRealtime(memoryId: string | undefined, onChange: () => void) {
  const supabase = createClient()
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!memoryId) return

    const debounced = debounce(() => onChangeRef.current(), 300)

    const channel = supabase
      .channel(`memory_social_${memoryId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_comments', filter: `memory_id=eq.${memoryId}` },
        () => { debounced() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'memory_reactions', filter: `memory_id=eq.${memoryId}` },
        () => { debounced() }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [memoryId, supabase])
}
