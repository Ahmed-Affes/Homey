'use client'

import { Film, Mic, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'
import { Badge } from '@/components/ui/badge'
import { preloadMemoryImage } from '@/lib/memories/memoryImagePreload'

interface MemoryGridProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

const TYPE_LABEL: Record<string, string> = {
  photo: 'memories.typePhoto',
  video: 'memories.typeVideo',
  audio: 'memories.typeAudio',
}

export function MemoryGrid({ memories, onSelect, className }: MemoryGridProps) {
  const { locale, t } = useTranslation()

  if (memories.length === 0) return null

  return (
    <div className={cn('grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3', className)}>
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
          className="group studio-panel p-2 text-left overflow-hidden hover:border-indigo-500/30 hover:shadow-md transition-all"
        >
          <div className="relative aspect-[4/5] rounded-lg overflow-hidden bg-secondary/50 flex items-center justify-center">
            {memory.media_type === 'photo' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={memory.thumb_url ?? memory.media_url}
                alt={memory.title || ''}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                loading="lazy"
                decoding="async"
              />
            ) : memory.media_type === 'video' ? (
              <>
                <video src={memory.media_url} className="h-full w-full object-cover" muted playsInline />
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <Film className="h-8 w-8 text-white drop-shadow" />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-indigo-500/70">
                <Mic className="h-10 w-10" />
              </div>
            )}
            {memory.is_favorite && (
              <div className="absolute top-2 right-2 h-6 w-6 rounded-full bg-background/85 backdrop-blur-sm flex items-center justify-center">
                <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
              </div>
            )}
            <Badge
              variant="secondary"
              className="absolute top-2 left-2 text-[9px] h-5 px-1.5 bg-background/80 backdrop-blur-sm"
            >
              {t(TYPE_LABEL[memory.media_type] ?? 'memories.typePhoto')}
            </Badge>
          </div>
          <div className="px-1 pt-2.5 pb-1 min-h-[3rem]">
            <p className="text-sm font-medium text-foreground line-clamp-1 leading-snug">
              {memory.title || new Date(memory.memory_date).toLocaleDateString(locale, {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-2">
              {new Date(memory.memory_date).toLocaleDateString(locale, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
              {(memory.comment_count ?? 0) > 0 && <span>💬 {memory.comment_count}</span>}
              {memory.reaction_counts && Object.values(memory.reaction_counts).reduce((a, b) => a + b, 0) > 0 && (
                <span>❤️ {Object.values(memory.reaction_counts).reduce((a, b) => a + b, 0)}</span>
              )}
            </p>
          </div>
        </button>
      ))}
    </div>
  )
}
