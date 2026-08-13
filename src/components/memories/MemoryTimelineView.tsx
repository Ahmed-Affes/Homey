'use client'

import { ChevronRight, Film, Mic, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { groupMemoriesBySeason } from '@/lib/memories/memoryStats'
import { useTranslation } from '@/components/providers/I18nProvider'

interface MemoryTimelineViewProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

const SEASON_LABEL: Record<string, 'memories.seasonWinter' | 'memories.seasonSpring' | 'memories.seasonSummer' | 'memories.seasonAutumn'> = {
  winter: 'memories.seasonWinter',
  spring: 'memories.seasonSpring',
  summer: 'memories.seasonSummer',
  autumn: 'memories.seasonAutumn',
}

export function MemoryTimelineView({ memories, onSelect, className }: MemoryTimelineViewProps) {
  const { locale, t } = useTranslation()
  const chapters = groupMemoriesBySeason(memories)
  if (chapters.length === 0) return null

  const indexById = new Map(memories.map((m, i) => [m.id, i]))

  return (
    <div className={cn('space-y-10', className)}>
      {chapters.map(({ year, season, items }) => (
        <section key={`${year}-${season}`} className="album-chapter">
          <div className="flex items-center gap-3 mb-4">
            <div className="album-chapter-marker shrink-0" />
            <div>
              <p className="text-[10px] font-semibold tracking-widest uppercase text-amber-500/70">
                {t(SEASON_LABEL[season] ?? 'memories.seasonSpring')}
              </p>
              <h3 className="text-lg font-semibold text-foreground">{year}</h3>
            </div>
            <span className="text-xs text-muted-foreground ml-auto">
              {t('memories.chapterCount', { n: items.length })}
            </span>
          </div>
          <div className="album-timeline-rail relative pl-6">
            <div className="album-timeline-line absolute left-[7px] top-0 bottom-0 w-px bg-gradient-to-b from-amber-500/40 via-amber-500/15 to-transparent" />
            <div className="flex gap-3 overflow-x-auto pb-2 snap-x scrollbar-none">
              {items.map((memory) => {
                const globalIndex = indexById.get(memory.id) ?? 0
                return (
                  <button
                    key={memory.id}
                    type="button"
                    onClick={() => onSelect(globalIndex)}
                    className="album-timeline-card snap-start shrink-0 group w-[140px] md:w-[160px]"
                  >
                    <div className="relative aspect-[3/4] rounded-lg overflow-hidden border border-white/8 bg-black/30">
                      {memory.media_type === 'photo' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={memory.media_url}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : memory.media_type === 'video' ? (
                        <>
                          <video src={memory.media_url} className="h-full w-full object-cover" muted playsInline />
                          <Film className="absolute inset-0 m-auto h-6 w-6 text-white/80" />
                        </>
                      ) : (
                        <Mic className="absolute inset-0 m-auto h-8 w-8 text-amber-500/60" />
                      )}
                      {memory.is_favorite && (
                        <Star className="absolute top-1.5 right-1.5 h-3 w-3 text-amber-400 fill-amber-400" />
                      )}
                    </div>
                    <p className="mt-2 text-[11px] font-medium text-foreground line-clamp-1">
                      {memory.title ||
                        new Date(memory.memory_date).toLocaleDateString(locale, {
                          month: 'short',
                          day: 'numeric',
                        })}
                    </p>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                      {new Date(memory.memory_date).toLocaleDateString(locale, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                      <ChevronRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover:opacity-60 group-hover:translate-x-0 transition-all" />
                    </p>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}
