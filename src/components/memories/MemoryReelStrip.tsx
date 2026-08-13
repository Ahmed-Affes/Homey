'use client'

import { Film, Mic, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'

interface MemoryReelStripProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

export function MemoryReelStrip({ memories, onSelect, className }: MemoryReelStripProps) {
  const { locale, t } = useTranslation()
  if (memories.length === 0) return null

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold tracking-widest uppercase text-amber-500/80">
          {t('memories.reelTitle')}
        </h3>
        <span className="text-[10px] text-muted-foreground">{t('memories.reelHint')}</span>
      </div>
      <div className="album-reel-track flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-none">
        {memories.map((memory, index) => (
          <button
            key={memory.id}
            type="button"
            onClick={() => onSelect(index)}
            className="album-film-frame snap-start shrink-0 group"
          >
            <div className="relative h-[120px] w-[88px] md:h-[140px] md:w-[100px] overflow-hidden bg-black/40">
              {memory.media_type === 'photo' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={memory.media_url}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  loading="lazy"
                />
              ) : memory.media_type === 'video' ? (
                <>
                  <video src={memory.media_url} className="h-full w-full object-cover" muted playsInline />
                  <Film className="absolute inset-0 m-auto h-6 w-6 text-white/80 drop-shadow" />
                </>
              ) : (
                <Mic className="absolute inset-0 m-auto h-8 w-8 text-amber-500/60" />
              )}
              {memory.is_favorite && (
                <Star className="absolute top-1.5 right-1.5 h-3 w-3 text-amber-400 fill-amber-400 drop-shadow" />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 pt-4">
                <p className="text-[9px] text-white/90 font-medium truncate">
                  {new Date(memory.memory_date).toLocaleDateString(locale, { month: 'short', year: '2-digit' })}
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
