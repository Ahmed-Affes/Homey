'use client'

import { useCallback, useEffect, useState } from 'react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

type FeedOpts = {
  year?: number | null
  mediaType?: string | null
  search?: string
  favoritesOnly?: boolean
  favoritedBy?: string | null
  albumId?: string | null
  albumPassword?: string | null
  taggedUserId?: string | null
  hasLocation?: boolean
  hasComments?: boolean
  sort?: 'newest' | 'oldest'
  onAlbumLocked?: () => void
}

export function useMemoriesFeed(opts?: FeedOpts) {
  const [memories, setMemories] = useState<MemoryWithUrl[]>([])
  const [onThisDay, setOnThisDay] = useState<MemoryWithUrl[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)

  const fetchPage = useCallback(async (append: boolean, nextCursor?: string | null) => {
    const params = new URLSearchParams({ limit: '24' })
    if (nextCursor) params.set('cursor', nextCursor)
    if (opts?.year) params.set('year', String(opts.year))
    if (opts?.mediaType) params.set('mediaType', opts.mediaType)
    if (opts?.search) params.set('search', opts.search)
    if (opts?.favoritesOnly) params.set('favorites', 'true')
    if (opts?.favoritedBy) params.set('favoritedBy', opts.favoritedBy)
    if (opts?.albumId) params.set('albumId', opts.albumId)
    if (opts?.albumPassword) params.set('albumPassword', opts.albumPassword)
    if (opts?.taggedUserId) params.set('taggedUserId', opts.taggedUserId)
    if (opts?.hasLocation) params.set('hasLocation', 'true')
    if (opts?.hasComments) params.set('hasComments', 'true')
    if (opts?.sort === 'oldest') params.set('sort', 'oldest')

    const res = await fetch(`/api/memories?${params}`)
    const json = await res.json()
    if (!res.ok) {
      if (json.locked) {
        opts?.onAlbumLocked?.()
        setMemories([])
        setTotal(0)
        setHasMore(false)
        return
      }
      throw new Error(json.error || 'Failed to load memories')
    }
    setTotal(json.total ?? 0)
    setHasMore(json.hasMore ?? false)
    setCursor(json.nextCursor ?? null)
    setMemories((prev) => {
      if (!append) return json.memories ?? []
      const seen = new Set(prev.map((m) => m.id))
      const merged = [...prev]
      for (const m of json.memories ?? []) {
        if (!seen.has(m.id)) merged.push(m)
      }
      return merged
    })
  }, [opts?.year, opts?.mediaType, opts?.search, opts?.favoritesOnly, opts?.favoritedBy, opts?.albumId, opts?.albumPassword, opts?.taggedUserId, opts?.hasLocation, opts?.hasComments, opts?.sort, opts?.onAlbumLocked])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      await fetchPage(false)
      const onDayRes = await fetch('/api/memories?onThisDay=true')
      if (onDayRes.ok) {
        const json = await onDayRes.json()
        setOnThisDay(json.memories ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [fetchPage])

  const silentRefresh = useCallback(async () => {
    try {
      await fetchPage(false)
      const onDayRes = await fetch('/api/memories?onThisDay=true')
      if (onDayRes.ok) {
        const json = await onDayRes.json()
        setOnThisDay(json.memories ?? [])
      }
    } catch {
      // background sync — ignore
    }
  }, [fetchPage])

  const fetchMemoryById = useCallback(async (id: string): Promise<MemoryWithUrl | null> => {
    const res = await fetch(`/api/memories/${id}`)
    if (!res.ok) return null
    const json = await res.json()
    return json.memory ?? null
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const loadMore = async () => {
    if (!hasMore || loadingMore || !cursor) return
    setLoadingMore(true)
    try {
      await fetchPage(true, cursor)
    } finally {
      setLoadingMore(false)
    }
  }

  const addMemory = (memory: MemoryWithUrl) => {
    setMemories((prev) => [memory, ...prev])
    setTotal((t) => t + 1)
  }

  const addMemories = (items: MemoryWithUrl[]) => {
    if (items.length === 0) return
    setMemories((prev) => {
      const seen = new Set(prev.map((m) => m.id))
      const merged = [...items.filter((m) => !seen.has(m.id)), ...prev]
      return merged
    })
    setTotal((t) => t + items.length)
  }

  const removeMemory = (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id))
    setOnThisDay((prev) => prev.filter((m) => m.id !== id))
    setTotal((t) => Math.max(0, t - 1))
  }

  const updateMemory = (memory: MemoryWithUrl) => {
    const patch = (list: MemoryWithUrl[]) => list.map((m) => (m.id === memory.id ? memory : m))
    setMemories((prev) => {
      const next = patch(prev)
      if (opts?.favoritesOnly && !memory.is_favorite) {
        setTotal((t) => Math.max(0, t - 1))
        return next.filter((m) => m.id !== memory.id)
      }
      return next
    })
    setOnThisDay(patch)
  }

  return {
    memories,
    onThisDay,
    total,
    loading,
    loadingMore,
    hasMore,
    refresh,
    silentRefresh,
    fetchMemoryById,
    loadMore,
    addMemory,
    addMemories,
    removeMemory,
    updateMemory,
  }
}
