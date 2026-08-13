'use client'

import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'

interface MemoryFavoritesStripProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

export function MemoryFavoritesStrip({ memories, onSelect, className }: MemoryFavoritesStripProps) {
  const { t } = useTranslation()
  if (memories.length === 0) return null

  return (
    <div className={cn('rounded-xl border border-border/60 bg-secondary/20 px-3 py-2.5', className)}>
      <div className="flex items-center gap-2 mb-2">
        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0" />
        <span className="text-xs font-medium text-foreground">{t('memories.familyFavorites')}</span>
        <span className="text-[10px] text-muted-foreground">{memories.length}</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-thin">
        {memories.map((memory, index) => (
          <button
            key={memory.id}
            type="button"
            onClick={() => onSelect(index)}
            className="group shrink-0 w-[72px] sm:w-20 rounded-lg overflow-hidden border border-border/50 hover:border-amber-500/40 transition-colors"
            title={memory.title || undefined}
          >
            <div className="aspect-square bg-secondary/50">
              {memory.media_type === 'photo' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={memory.thumb_url ?? memory.media_url}
                  alt={memory.title || ''}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-[10px] text-muted-foreground">
                  {memory.media_type}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
