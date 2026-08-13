'use client'

import { useCallback, useEffect, useState } from 'react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

export function useMemoriesFeed(opts?: { year?: number | null; mediaType?: string | null }) {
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

    const res = await fetch(`/api/memories?${params}`)
    if (!res.ok) throw new Error('Failed to load memories')
    const json = await res.json()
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
  }, [opts?.year, opts?.mediaType])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [_, onDayRes] = await Promise.all([
        fetchPage(false),
        fetch('/api/memories?onThisDay=true'),
      ])
      if (onDayRes.ok) {
        const json = await onDayRes.json()
        setOnThisDay(json.memories ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [fetchPage])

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
    setMemories(patch)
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
    loadMore,
    addMemory,
    addMemories,
    removeMemory,
    updateMemory,
  }
}
