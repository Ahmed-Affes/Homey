'use client'

import { Folder, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { LibraryView } from '@/components/memories/MemoryLibraryRail'

interface MemoryFeedContextProps {
  view: LibraryView
  total: number
  members: { user_id: string; full_name: string | null }[]
  currentUserId?: string
  albumName?: string | null
  className?: string
}

export function MemoryFeedContext({
  view,
  total,
  members,
  currentUserId,
  albumName,
  className,
}: MemoryFeedContextProps) {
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
    label = albumName || t('memories.albumView')
  }

  return (
    <div
      className={cn(
        'flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm',
        view.type === 'favorites'
          ? 'bg-amber-500/[0.07] text-amber-900 dark:text-amber-100'
          : 'bg-indigo-500/[0.07] text-foreground',
        className
      )}
    >
      {view.type === 'favorites' ? (
        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0" />
      ) : (
        <Folder className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
      )}
      <span className="font-medium truncate">{label}</span>
      <span className="text-xs opacity-60 tabular-nums shrink-0">
        {t('memories.feedCount', { n: total })}
      </span>
    </div>
  )
}
