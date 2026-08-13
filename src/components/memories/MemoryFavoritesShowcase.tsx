'use client'

import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { memoryDisplayTitle } from '@/lib/memories/memoryDisplay'
import { useTranslation } from '@/components/providers/I18nProvider'
import { cn } from '@/lib/utils'

type FavoriteShelf = {
  userId: string
  name: string
  isMe: boolean
  total: number
  memories: MemoryWithUrl[]
}

interface MemoryFavoritesShowcaseProps {
  onSelect: (memories: MemoryWithUrl[], index: number) => void
  className?: string
}

function ShelfGrid({
  memories,
  onSelect,
  locale,
}: {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  locale: string
}) {
  const n = memories.length
  if (n === 0) return null

  if (n === 1) {
    const m = memories[0]
    return (
      <button
        type="button"
        onClick={() => onSelect(0)}
        className="group relative w-full overflow-hidden rounded-2xl aspect-[21/9] min-h-[200px] sm:min-h-[240px] text-left"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={m.thumb_url ?? m.media_url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5">
          <p className="text-base sm:text-lg font-semibold text-white truncate">{memoryDisplayTitle(m, locale)}</p>
          {m.location_name && (
            <p className="text-xs text-white/70 mt-0.5 truncate">{m.location_name}</p>
          )}
        </div>
      </button>
    )
  }

  if (n === 2) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {memories.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(i)}
            className="group relative overflow-hidden rounded-xl aspect-[4/3] text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={m.thumb_url ?? m.media_url}
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent opacity-80 group-hover:opacity-100 transition-opacity" />
            <p className="absolute bottom-2 left-2 right-2 text-xs sm:text-sm font-medium text-white truncate">
              {memoryDisplayTitle(m, locale)}
            </p>
          </button>
        ))}
      </div>
    )
  }

  const [hero, ...rest] = memories.slice(0, 5)

  return (
    <div className="grid grid-cols-12 gap-2 sm:gap-3 auto-rows-[minmax(100px,1fr)] min-h-[220px] sm:min-h-[260px]">
      <button
        type="button"
        onClick={() => onSelect(0)}
        className="group relative col-span-12 sm:col-span-7 row-span-2 overflow-hidden rounded-xl text-left min-h-[180px]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={hero.thumb_url ?? hero.media_url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
        <p className="absolute bottom-3 left-3 right-3 text-sm sm:text-base font-semibold text-white truncate">
          {memoryDisplayTitle(hero, locale)}
        </p>
      </button>
      <div className="col-span-12 sm:col-span-5 grid grid-cols-2 sm:grid-cols-1 gap-2 sm:gap-3 row-span-2">
        {rest.map((m, idx) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(idx + 1)}
            className="group relative overflow-hidden rounded-xl aspect-square sm:aspect-auto sm:flex-1 text-left min-h-[80px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={m.thumb_url ?? m.media_url}
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/30 group-hover:bg-black/20 transition-colors" />
          </button>
        ))}
      </div>
    </div>
  )
}

export function MemoryFavoritesShowcase({ onSelect, className }: MemoryFavoritesShowcaseProps) {
  const { t, locale } = useTranslation()
  const [shelves, setShelves] = useState<FavoriteShelf[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void fetch('/api/memories/favorites/board')
      .then((r) => r.json())
      .then((json) => {
        const list = (json.shelves ?? []) as FavoriteShelf[]
        setShelves(list)
        const mine = list.find((s) => s.isMe)
        setActiveId(mine?.userId ?? list[0]?.userId ?? null)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading || shelves.length === 0) return null

  const active = shelves.find((s) => s.userId === activeId) ?? shelves[0]

  return (
    <section className={cn('relative', className)}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0">
            <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground leading-tight">
              {active.isMe ? t('memories.myFavorites') : t('memories.memberFavorites', { name: active.name })}
            </h2>
            <p className="text-[10px] text-muted-foreground">
              {t('memories.favoritesCount', { n: active.total })}
            </p>
          </div>
        </div>
      </div>

      {shelves.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3 scrollbar-thin -mx-0.5 px-0.5">
          {shelves.map((shelf) => (
            <button
              key={shelf.userId}
              type="button"
              onClick={() => setActiveId(shelf.userId)}
              className={cn(
                'inline-flex items-center gap-1.5 shrink-0 h-8 px-3 rounded-full text-xs font-medium border transition-all',
                activeId === shelf.userId
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40'
                  : 'bg-background/60 text-muted-foreground border-border/50 hover:border-amber-500/25 hover:text-foreground'
              )}
            >
              <Star className={cn('h-3 w-3', activeId === shelf.userId && 'fill-current')} />
              {shelf.isMe ? t('memories.myPicks') : shelf.name}
              <span className="text-[10px] opacity-60 tabular-nums">{shelf.total}</span>
            </button>
          ))}
        </div>
      )}

      <ShelfGrid
        memories={active.memories}
        locale={locale}
        onSelect={(i) => onSelect(active.memories, i)}
      />
    </section>
  )
}
