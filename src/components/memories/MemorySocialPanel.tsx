'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useMemorySocialRealtime } from '@/lib/memories/useMemoriesRealtime'
import type { MemoryComment } from '@/types/database'
import { cn } from '@/lib/utils'

const REACTIONS = [
  { emoji: 'heart', icon: '❤️' },
  { emoji: 'laugh', icon: '😂' },
  { emoji: 'sad', icon: '😢' },
  { emoji: 'wow', icon: '😮' },
] as const

interface MemorySocialPanelProps {
  memoryId: string
  className?: string
}

export function MemorySocialPanel({ memoryId, className }: MemorySocialPanelProps) {
  const { t, locale } = useTranslation()
  const [comments, setComments] = useState<MemoryComment[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [userReaction, setUserReaction] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [loading, setLoading] = useState(true)
  const [posting, setPosting] = useState(false)

  const load = useCallback(async () => {
    const [cRes, rRes] = await Promise.all([
      fetch(`/api/memories/${memoryId}/comments`),
      fetch(`/api/memories/${memoryId}/reactions`),
    ])
    if (cRes.ok) {
      const json = await cRes.json()
      setComments(json.comments ?? [])
    }
    if (rRes.ok) {
      const json = await rRes.json()
      setCounts(json.counts ?? {})
      setUserReaction(json.userReaction ?? null)
    }
    setLoading(false)
  }, [memoryId])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  useMemorySocialRealtime(memoryId, () => { void load() })

  const react = async (emoji: string) => {
    const res = await fetch(`/api/memories/${memoryId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    })
    if (res.ok) {
      const json = await res.json()
      setUserReaction(json.userReaction)
      void load()
    }
  }

  const postComment = async () => {
    if (!commentText.trim()) return
    setPosting(true)
    try {
      const res = await fetch(`/api/memories/${memoryId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: commentText }),
      })
      const json = await res.json()
      if (res.ok) {
        setComments((prev) => [...prev, json.comment])
        setCommentText('')
      }
    } finally {
      setPosting(false)
    }
  }

  if (loading) {
    return (
      <div className={cn('flex justify-center py-4', className)}>
        <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
      </div>
    )
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center gap-2 flex-wrap">
        {REACTIONS.map(({ emoji, icon }) => (
          <button
            key={emoji}
            type="button"
            onClick={() => void react(emoji)}
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm border transition-colors',
              userReaction === emoji
                ? 'bg-indigo-500/15 border-indigo-500/30'
                : 'border-border/60 hover:bg-secondary/60'
            )}
          >
            <span>{icon}</span>
            {(counts[emoji] ?? 0) > 0 && (
              <span className="text-[10px] text-muted-foreground tabular-nums">{counts[emoji]}</span>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-2 max-h-[160px] overflow-y-auto">
        {comments.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('memories.noComments')}</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="text-sm">
              <span className="font-medium text-foreground">{c.author_name || t('memories.someone')}</span>
              <span className="text-muted-foreground text-[10px] ml-2">
                {new Date(c.created_at).toLocaleDateString(locale, { month: 'short', day: 'numeric' })}
              </span>
              <p className="text-muted-foreground mt-0.5">{c.body}</p>
            </div>
          ))
        )}
      </div>

      <div className="flex gap-2">
        <Input
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder={t('memories.commentPlaceholder')}
          className="h-9 text-sm"
          onKeyDown={(e) => {
            if (e.key === ' ') e.stopPropagation()
            if (e.key === 'Enter') void postComment()
          }}
        />
        <Button size="icon" className="h-9 w-9 shrink-0" disabled={posting} onClick={() => void postComment()}>
          {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  )
}
