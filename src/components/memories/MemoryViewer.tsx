'use client'

import { useEffect, useCallback, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X, Trash2, Mic, Film, ImageIcon } from 'lucide-react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { formatMemoryDate, yearsAgo } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface MemoryViewerProps {
  memories: MemoryWithUrl[]
  initialIndex: number
  open: boolean
  onClose: () => void
  canDelete?: (memory: MemoryWithUrl) => boolean
  onDelete?: (memory: MemoryWithUrl) => void
}

export function MemoryViewer({
  memories,
  initialIndex,
  open,
  onClose,
  canDelete,
  onDelete,
}: MemoryViewerProps) {
  const { locale, t } = useTranslation()
  const [index, setIndex] = useState(initialIndex)

  useEffect(() => {
    if (open) setIndex(initialIndex)
  }, [open, initialIndex])

  const current = memories[index]
  const hasPrev = index > 0
  const hasNext = index < memories.length - 1

  const goPrev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])
  const goNext = useCallback(() => setIndex((i) => Math.min(memories.length - 1, i + 1)), [memories.length])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') goPrev()
      if (e.key === 'ArrowRight') goNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, goPrev, goNext])

  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  if (!open || !current) return null

  const ago = yearsAgo(current.memory_date)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 glass-panel shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {formatMemoryDate(current.memory_date, locale)}
              </p>
              {ago > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t('memories.yearsAgo', { n: ago })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {canDelete?.(current) && onDelete && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-destructive hover:bg-destructive/10"
                  onClick={() => onDelete(current)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onClose}>
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div className="flex-1 relative flex items-center justify-center min-h-0 p-4 md:p-8">
            {hasPrev && (
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-2 md:left-6 z-10 h-11 w-11 rounded-full border border-border/60 bg-card/80 backdrop-blur-sm flex items-center justify-center hover:bg-secondary transition-colors"
                aria-label="Previous"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <motion.div
              key={current.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.25 }}
              className="studio-panel max-w-4xl w-full max-h-full flex flex-col overflow-hidden p-0"
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.15}
              onDragEnd={(_, info) => {
                if (info.offset.x > 80) goPrev()
                else if (info.offset.x < -80) goNext()
              }}
            >
              <div className="flex-1 min-h-0 flex items-center justify-center p-4 bg-secondary/30">
                {current.media_type === 'photo' && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={current.media_url}
                    alt={current.title || ''}
                    className="max-h-[min(65dvh,520px)] w-auto max-w-full object-contain rounded-lg"
                  />
                )}
                {current.media_type === 'video' && (
                  <video
                    src={current.media_url}
                    controls
                    playsInline
                    className="max-h-[min(65dvh,520px)] w-full max-w-full rounded-lg bg-black"
                  />
                )}
                {current.media_type === 'audio' && (
                  <div className="w-full max-w-md text-center space-y-6 py-8">
                    <div className="mx-auto h-20 w-20 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                      <Mic className="h-9 w-9 text-indigo-500" />
                    </div>
                    <audio controls src={current.media_url} className="w-full" />
                  </div>
                )}
              </div>
              <div className="px-4 py-3 border-t border-border/60 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-[10px] h-5 gap-1">
                    {current.media_type === 'photo' && <ImageIcon className="h-3 w-3" />}
                    {current.media_type === 'video' && <Film className="h-3 w-3" />}
                    {current.media_type === 'audio' && <Mic className="h-3 w-3" />}
                    {current.media_type}
                  </Badge>
                  {current.author_name && (
                    <span className="text-[10px] text-muted-foreground">
                      {t('memories.addedBy', { name: current.author_name })}
                    </span>
                  )}
                </div>
                {current.title && (
                  <h3 className="text-base font-semibold text-foreground leading-snug">{current.title}</h3>
                )}
                {current.caption && (
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{current.caption}</p>
                )}
              </div>
            </motion.div>

            {hasNext && (
              <button
                type="button"
                onClick={goNext}
                className="absolute right-2 md:right-6 z-10 h-11 w-11 rounded-full border border-border/60 bg-card/80 backdrop-blur-sm flex items-center justify-center hover:bg-secondary transition-colors"
                aria-label="Next"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="shrink-0 py-3 text-center text-xs text-muted-foreground border-t border-border/40">
            {index + 1} / {memories.length}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
