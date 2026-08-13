'use client'

import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { LibraryView } from '@/components/memories/MemoryLibraryRail'

interface MemoryFeedContextProps {
  view: LibraryView
  total: number
  members: { user_id: string; full_name: string | null }[]
  currentUserId?: string
  className?: string
}

export function MemoryFeedContext({ view, total, members, currentUserId, className }: MemoryFeedContextProps) {
  const { t } = useTranslation()

  if (view.type === 'all') return null

  let label = ''
  if (view.type === 'favorites') {
    const isMe = view.userId === currentUserId
    if (isMe) label = t('memories.myFavorites')
    else {
      const name = members.find((m) => m.user_id === view.userId)?.full_name?.split(' ')[0] ?? 'Member'
      label = t('memories.memberFavorites', { name })
    }
  } else if (view.type === 'album') {
    label = t('memories.albumView')
  }

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-xl border border-border/50 bg-secondary/25 text-sm',
        view.type === 'favorites' && 'border-amber-500/20 bg-amber-500/[0.06]',
        className
      )}
    >
      {view.type === 'favorites' && <Star className="h-4 w-4 text-amber-500 fill-amber-500 shrink-0" />}
      <span className="font-medium text-foreground">{label}</span>
      <span className="text-muted-foreground text-xs">·</span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {t('memories.feedCount', { n: total })}
      </span>
      <span className="ml-auto text-[10px] text-muted-foreground hidden sm:inline">
        {t('memories.infiniteScrollHint')}
      </span>
    </div>
  )
}
