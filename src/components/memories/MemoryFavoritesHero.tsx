'use client'

import { Star } from 'lucide-react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'
import { cn } from '@/lib/utils'

interface MemoryFavoritesHeroProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

export function MemoryFavoritesHero({ memories, onSelect, className }: MemoryFavoritesHeroProps) {
  const { t } = useTranslation()
  if (memories.length === 0) return null

  const featured = memories.slice(0, 6)

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-2xl border border-amber-500/20',
        'bg-gradient-to-r from-amber-500/10 via-background to-indigo-500/10',
        className
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(251,191,36,0.12),transparent_55%)] pointer-events-none" />
      <div className="relative px-4 pt-3 pb-4 sm:px-5 sm:pt-4 sm:pb-5">
        <div className="flex items-center gap-2 mb-3">
          <Star className="h-4 w-4 text-amber-500 fill-amber-500 shrink-0" />
          <h2 className="text-sm font-semibold text-foreground">{t('memories.familyFavorites')}</h2>
          <span className="text-[10px] text-muted-foreground tabular-nums">{memories.length}</span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin items-end">
          {featured.map((memory, index) => (
            <button
              key={memory.id}
              type="button"
              onClick={() => onSelect(index)}
              className="group shrink-0 text-left"
              title={memory.title || undefined}
            >
              <div
                className={cn(
                  'rounded-xl overflow-hidden border-2 border-white/10 shadow-lg shadow-black/20',
                  'transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-xl',
                  index === 0 ? 'w-[140px] sm:w-[168px]' : 'w-[100px] sm:w-[120px]'
                )}
              >
                <div className={cn('bg-secondary/40', index === 0 ? 'aspect-[4/5]' : 'aspect-square')}>
                  {memory.media_type === 'photo' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={memory.thumb_url ?? memory.media_url}
                      alt={memory.title || ''}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-[10px] text-muted-foreground uppercase">
                      {memory.media_type}
                    </div>
                  )}
                </div>
              </div>
              {memory.title && (
                <p className="mt-1.5 text-[10px] text-muted-foreground truncate max-w-[120px] group-hover:text-foreground transition-colors">
                  {memory.title}
                </p>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
