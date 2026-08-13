'use client'

import { Film, Mic, ImageIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { formatMemoryDate } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'

interface MemoryGridProps {
  memories: MemoryWithUrl[]
  onSelect: (index: number) => void
  className?: string
}

export function MemoryGrid({ memories, onSelect, className }: MemoryGridProps) {
  const { locale } = useTranslation()

  if (memories.length === 0) return null

  return (
    <div className={cn('grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4', className)}>
      {memories.map((memory, index) => (
        <button
          key={memory.id}
          type="button"
          onClick={() => onSelect(index)}
          className="memory-polaroid group text-left"
        >
          <div className="memory-polaroid-photo aspect-[4/5] overflow-hidden bg-amber-100/80 flex items-center justify-center relative">
            {memory.media_type === 'photo' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={memory.media_url}
                alt={memory.title || ''}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                loading="lazy"
              />
            ) : memory.media_type === 'video' ? (
              <>
                <video src={memory.media_url} className="h-full w-full object-cover" muted playsInline />
                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <Film className="h-8 w-8 text-white/90 drop-shadow" />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-amber-900/50">
                <Mic className="h-10 w-10" />
                <ImageIcon className="h-4 w-4 opacity-0" />
              </div>
            )}
          </div>
          <div className="memory-polaroid-caption px-2 py-2.5">
            <p className="font-serif text-sm text-amber-950 line-clamp-1 leading-snug">
              {memory.title || formatMemoryDate(memory.memory_date, locale)}
            </p>
            <p className="text-[10px] text-amber-900/50 mt-0.5 uppercase tracking-wider">
              {new Date(memory.memory_date).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
        </button>
      ))}
    </div>
  )
}
