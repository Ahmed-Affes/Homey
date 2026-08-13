'use client'

import { Film, Mic, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'

interface MemoryMosaicGridProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

/** Bento-style tile spans — repeats every 12 items for visual rhythm */
function mosaicSpan(index: number): string {
  const pattern = [
    'col-span-2 row-span-2', // hero tile
    'col-span-1 row-span-1',
    'col-span-1 row-span-2', // tall
    'col-span-1 row-span-1',
    'col-span-1 row-span-1',
    'col-span-2 row-span-1', // wide
    'col-span-1 row-span-1',
    'col-span-1 row-span-2',
    'col-span-1 row-span-1',
    'col-span-1 row-span-1',
    'col-span-1 row-span-1',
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
        'album-mosaic grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 auto-rows-[120px] sm:auto-rows-[140px] gap-2 md:gap-3',
        className
      )}
    >
      {memories.map((memory, index) => (
        <button
          key={memory.id}
          type="button"
          onClick={() => onSelect(index)}
          className={cn(
            'album-mosaic-tile group relative overflow-hidden rounded-xl border border-white/5 text-left',
            mosaicSpan(index)
          )}
        >
          <div className="absolute inset-0 bg-secondary/40">
            {memory.media_type === 'photo' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={memory.media_url}
                alt={memory.title || ''}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                loading="lazy"
              />
            ) : memory.media_type === 'video' ? (
              <>
                <video src={memory.media_url} className="h-full w-full object-cover" muted playsInline />
                <Film className="absolute inset-0 m-auto h-8 w-8 text-white/80 drop-shadow-lg" />
              </>
            ) : (
              <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-indigo-950/80 to-amber-950/40">
                <Mic className="h-10 w-10 text-amber-500/70" />
              </div>
            )}
          </div>
          <div className="album-mosaic-vignette absolute inset-0 pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 p-2.5 pt-8 bg-gradient-to-t from-black/85 via-black/40 to-transparent translate-y-1 opacity-90 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
            <p className="text-xs font-medium text-white line-clamp-1 leading-snug">
              {memory.title ||
                new Date(memory.memory_date).toLocaleDateString(locale, {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
            </p>
            <p className="text-[10px] text-white/60 mt-0.5">
              {new Date(memory.memory_date).toLocaleDateString(locale, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>
          {memory.is_favorite && (
            <Star className="absolute top-2 right-2 h-3.5 w-3.5 text-amber-400 fill-amber-400 drop-shadow z-10" />
          )}
          {memory.media_type !== 'photo' && (
            <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded text-[9px] font-medium bg-black/50 text-white/80 backdrop-blur-sm">
              {t(`memories.type${memory.media_type === 'video' ? 'Video' : 'Audio'}`)}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
