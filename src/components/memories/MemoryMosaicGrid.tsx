'use client'

import { Film, Mic, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'
import { preloadMemoryImage } from '@/lib/memories/memoryImagePreload'

interface MemoryMosaicGridProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

function tileSpan(index: number, total: number): string {
  if (total <= 4) return 'col-span-1 row-span-1'
  if (total === 1) return 'col-span-2 sm:col-span-2 row-span-2'
  if (total === 2) return index === 0 ? 'col-span-2 row-span-2' : 'col-span-1 row-span-2'
  const pattern = [
    'col-span-2 row-span-2',
    'col-span-1 row-span-1',
    'col-span-1 row-span-2',
    'col-span-1 row-span-1',
    'col-span-1 row-span-1',
    'col-span-2 row-span-1',
    'col-span-1 row-span-1',
    'col-span-1 row-span-1',
    'col-span-1 row-span-2',
    'col-span-1 row-span-1',
  ]
  return pattern[index % pattern.length]
}

export function MemoryMosaicGrid({ memories, onSelect, className }: MemoryMosaicGridProps) {
  const { locale, t } = useTranslation()
  if (memories.length === 0) return null

  return (
    <div
      className={cn(
        'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 auto-rows-[100px] sm:auto-rows-[120px] gap-2 sm:gap-2.5',
        className
      )}
    >
      {memories.map((memory, index) => (
        <button
          key={memory.id}
          type="button"
          onPointerEnter={() => {
            if (memory.media_type === 'photo') void preloadMemoryImage(memory.media_url)
          }}
          onPointerDown={() => {
            if (memory.media_type === 'photo') void preloadMemoryImage(memory.media_url)
          }}
          onClick={() => onSelect(index)}
          className={cn(
            'group relative overflow-hidden rounded-xl border border-border/60 bg-secondary/30 text-left',
            'hover:border-indigo-500/35 hover:shadow-md transition-all duration-200',
            tileSpan(index, memories.length)
          )}
        >
          <div className="absolute inset-0">
            {memory.media_type === 'photo' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={memory.thumb_url ?? memory.media_url}
                alt={memory.title || ''}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                loading="lazy"
                decoding="async"
              />
            ) : memory.media_type === 'video' ? (
              <>
                <video src={memory.media_url} className="h-full w-full object-cover" muted playsInline />
                <Film className="absolute inset-0 m-auto h-7 w-7 text-white/90 drop-shadow-lg" />
              </>
            ) : (
              <div className="h-full w-full flex items-center justify-center bg-indigo-500/10">
                <Mic className="h-9 w-9 text-indigo-500/70" />
              </div>
            )}
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-80 group-hover:opacity-100 transition-opacity" />
          <div className="absolute inset-x-0 bottom-0 p-2.5">
            <p className="text-[11px] sm:text-xs font-medium text-white line-clamp-1">
              {memory.title ||
                new Date(memory.memory_date).toLocaleDateString(locale, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              {(memory.comment_count ?? 0) > 0 && (
                <span className="text-[9px] text-white/70">💬 {memory.comment_count}</span>
              )}
              {memory.is_favorite && <Star className="h-3 w-3 text-amber-400 fill-amber-400" />}
            </div>
          </div>
          {memory.media_type !== 'photo' && (
            <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded text-[9px] font-medium bg-black/50 text-white/85 backdrop-blur-sm">
              {t(`memories.type${memory.media_type === 'video' ? 'Video' : 'Audio'}`)}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
