'use client'

import { useEffect, useCallback, useState, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  X,
  Trash2,
  Mic,
  Film,
  ImageIcon,
  Star,
  Pencil,
  Download,
  Play,
  Pause,
} from 'lucide-react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { formatMemoryDate, yearsAgo } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface MemoryViewerProps {
  memories: MemoryWithUrl[]
  initialIndex: number
  open: boolean
  onClose: () => void
  canDelete?: (memory: MemoryWithUrl) => boolean
  canEdit?: (memory: MemoryWithUrl) => boolean
  onDelete?: (memory: MemoryWithUrl) => void
  onEdit?: (memory: MemoryWithUrl) => void
  onFavoriteChange?: (memory: MemoryWithUrl) => void
  cinematic?: boolean
}

const SLIDESHOW_MS = 4500

export function MemoryViewer({
  memories,
  initialIndex,
  open,
  onClose,
  canDelete,
  canEdit,
  onDelete,
  onEdit,
  onFavoriteChange,
  cinematic = false,
}: MemoryViewerProps) {
  const { locale, t } = useTranslation()
  const [index, setIndex] = useState(initialIndex)
  const [slideshow, setSlideshow] = useState(false)
  const [favBusy, setFavBusy] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (open) {
      setIndex(initialIndex)
      setSlideshow(false)
    }
  }, [open, initialIndex])

  const current = memories[index]
  const hasPrev = index > 0
  const hasNext = index < memories.length - 1

  const goPrev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])
  const goNext = useCallback(() => setIndex((i) => Math.min(memories.length - 1, i + 1)), [memories.length])

  useEffect(() => {
    if (!open || !slideshow || memories.length <= 1) return
    const timer = setInterval(() => {
      setIndex((i) => (i < memories.length - 1 ? i + 1 : 0))
    }, SLIDESHOW_MS)
    return () => clearInterval(timer)
  }, [open, slideshow, memories.length])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') goPrev()
      if (e.key === 'ArrowRight') goNext()
      if (e.key === ' ') {
        e.preventDefault()
        setSlideshow((s) => !s)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, goPrev, goNext])

  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  const toggleFavorite = async () => {
    if (!current || favBusy) return
    setFavBusy(true)
    try {
      const res = await fetch(`/api/memories/${current.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_favorite: !current.is_favorite }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      onFavoriteChange?.(json.memory)
    } finally {
      setFavBusy(false)
    }
  }

  if (!open || !current) return null

  const ago = yearsAgo(current.memory_date)
  const downloadName = current.title || `memory-${current.memory_date}`

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className={cn(
            'fixed inset-0 z-50 flex flex-col',
            cinematic ? 'album-viewer-cinema' : 'bg-background/95 backdrop-blur-md'
          )}
        >
          <div className={cn(
            'flex items-center justify-between px-4 py-3 shrink-0 gap-2',
            cinematic
              ? 'border-b border-white/5 bg-black/60 backdrop-blur-md'
              : 'border-b border-border/60 glass-panel'
          )}>
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-medium truncate', cinematic && 'text-white/90')}>
                {formatMemoryDate(current.memory_date, locale)}
              </p>
              {ago > 0 && (
                <p className={cn('text-xs mt-0.5', cinematic ? 'text-white/50' : 'text-muted-foreground')}>
                  {t('memories.yearsAgo', { n: ago })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {memories.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9"
                  onClick={() => setSlideshow((s) => !s)}
                  title={slideshow ? t('memories.slideshowStop') : t('memories.slideshowStart')}
                >
                  {slideshow ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className={cn('h-9 w-9', current.is_favorite && 'text-amber-500')}
                disabled={favBusy}
                onClick={() => void toggleFavorite()}
                title={current.is_favorite ? t('memories.unfavorite') : t('memories.favorite')}
              >
                <Star className={cn('h-4 w-4', current.is_favorite && 'fill-current')} />
              </Button>
              <a
                href={current.media_url}
                download={downloadName}
                target="_blank"
                rel="noopener noreferrer"
                title={t('memories.download')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary transition-colors"
              >
                <Download className="h-4 w-4" />
              </a>
              {canEdit?.(current) && onEdit && (
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => onEdit(current)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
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

          {cinematic && <div className="album-letterbox-bar h-6 md:h-10" />}

          <div className={cn('flex-1 relative flex items-center justify-center min-h-0', cinematic ? 'px-0' : 'p-4 md:p-8')}>
            {hasPrev && !slideshow && (
              <button
                type="button"
                onClick={goPrev}
                className={cn(
                  'absolute left-2 md:left-6 z-10 h-11 w-11 rounded-full flex items-center justify-center transition-colors',
                  cinematic
                    ? 'border border-white/10 bg-black/50 text-white/80 hover:bg-white/10'
                    : 'border border-border/60 bg-card/80 backdrop-blur-sm hover:bg-secondary'
                )}
                aria-label="Previous"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div className={cn(cinematic ? 'album-viewer-stage w-full' : 'w-full max-w-4xl flex flex-col')}>
              {cinematic && <div className="album-viewer-vignette" />}
              <motion.div
                key={current.id}
                initial={{ opacity: 0, scale: cinematic ? 0.98 : 1, x: cinematic ? 0 : 40 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: cinematic ? 0.98 : 1, x: cinematic ? 0 : -40 }}
                transition={{ duration: cinematic ? 0.4 : 0.25 }}
                className={cn(
                  cinematic
                    ? 'relative z-[1] w-full h-full flex flex-col items-center justify-center'
                    : 'studio-panel max-w-4xl w-full max-h-full flex flex-col overflow-hidden p-0'
                )}
                drag={slideshow || cinematic ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.15}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 80) goPrev()
                  else if (info.offset.x < -80) goNext()
                }}
              >
                <div className={cn(
                  'flex-1 min-h-0 flex items-center justify-center',
                  cinematic ? 'w-full p-2 md:p-6' : 'p-4 bg-secondary/30'
                )}>
                  {current.media_type === 'photo' && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={current.media_url}
                      alt={current.title || ''}
                      className={cn(
                        cinematic
                          ? 'max-h-[min(58dvh,480px)] w-auto max-w-[min(92vw,900px)] object-contain'
                          : 'max-h-[min(65dvh,520px)] w-auto max-w-full object-contain rounded-lg',
                        cinematic && slideshow && 'album-ken-burns'
                      )}
                    />
                  )}
                  {current.media_type === 'video' && (
                    <video
                      ref={videoRef}
                      key={current.media_url}
                      src={current.media_url}
                      controls
                      autoPlay={slideshow}
                      playsInline
                      className={cn(
                        'w-full max-w-full bg-black',
                        cinematic
                          ? 'max-h-[min(58dvh,480px)] max-w-[min(92vw,900px)]'
                          : 'max-h-[min(65dvh,520px)] rounded-lg'
                      )}
                    />
                  )}
                  {current.media_type === 'audio' && (
                    <div className="w-full max-w-md text-center space-y-6 py-8">
                      <div className={cn(
                        'mx-auto h-20 w-20 rounded-2xl flex items-center justify-center',
                        cinematic
                          ? 'bg-amber-500/10 border border-amber-500/25'
                          : 'bg-indigo-500/10 border border-indigo-500/20'
                      )}>
                        <Mic className={cn('h-9 w-9', cinematic ? 'text-amber-500' : 'text-indigo-500')} />
                      </div>
                      <audio controls autoPlay={slideshow} src={current.media_url} className="w-full" />
                    </div>
                  )}
                </div>
                <div className={cn(
                  'space-y-1 shrink-0',
                  cinematic
                    ? 'absolute bottom-4 left-4 right-4 md:bottom-8 md:left-8 md:right-8 p-4 rounded-xl bg-black/55 backdrop-blur-md border border-white/8'
                    : 'px-4 py-3 border-t border-border/60'
                )}>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-[10px] h-5 gap-1">
                    {current.media_type === 'photo' && <ImageIcon className="h-3 w-3" />}
                    {current.media_type === 'video' && <Film className="h-3 w-3" />}
                    {current.media_type === 'audio' && <Mic className="h-3 w-3" />}
                    {current.media_type}
                  </Badge>
                  {current.is_favorite && (
                    <Badge variant="secondary" className="text-[10px] h-5 gap-1 text-amber-600 dark:text-amber-400">
                      <Star className="h-3 w-3 fill-current" />
                      {t('memories.favorite')}
                    </Badge>
                  )}
                  {current.author_name && (
                    <span className="text-[10px] text-muted-foreground">
                      {t('memories.addedBy', { name: current.author_name })}
                    </span>
                  )}
                </div>
                {current.title && (
                  <h3 className={cn('text-base font-semibold leading-snug', cinematic ? 'text-white' : 'text-foreground')}>{current.title}</h3>
                )}
                {current.caption && (
                  <p className={cn(
                    'text-sm leading-relaxed whitespace-pre-wrap',
                    cinematic ? 'text-white/70' : 'text-muted-foreground'
                  )}>{current.caption}</p>
                )}
              </div>
            </motion.div>
            </div>

            {hasNext && !slideshow && (
              <button
                type="button"
                onClick={goNext}
                className={cn(
                  'absolute right-2 md:right-6 z-10 h-11 w-11 rounded-full flex items-center justify-center transition-colors',
                  cinematic
                    ? 'border border-white/10 bg-black/50 text-white/80 hover:bg-white/10'
                    : 'border border-border/60 bg-card/80 backdrop-blur-sm hover:bg-secondary'
                )}
                aria-label="Next"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {cinematic && <div className="album-letterbox-bar h-6 md:h-10" />}

          <div className={cn(
            'shrink-0 py-3 text-center text-xs border-t',
            cinematic
              ? 'text-white/40 border-white/5 bg-black/40'
              : 'text-muted-foreground border-border/40'
          )}>
            {slideshow && <span className={cn('mr-2', cinematic ? 'text-amber-400' : 'text-indigo-500')}>{t('memories.slideshowActive')}</span>}
            {index + 1} / {memories.length}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
