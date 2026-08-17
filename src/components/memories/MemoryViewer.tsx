'use client'

import { useEffect, useCallback, useState, useRef, useLayoutEffect } from 'react'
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
  Loader2,
  Pause,
  Share2,
  Tag,
  User,
  Clock,
} from 'lucide-react'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { formatMemoryDate, yearsAgo } from '@/lib/memories/memoryHelpers'
import { useTranslation } from '@/components/providers/I18nProvider'
import { MemorySocialPanel } from '@/components/memories/MemorySocialPanel'
import { LocationMapPreview, hasLocationData } from '@/components/location/LocationMapPreview'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  isMemoryImageCached,
  preloadMemoryImage,
  preloadMemoryNeighbors,
} from '@/lib/memories/memoryImagePreload'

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
  onShare?: (memory: MemoryWithUrl) => void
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
  onShare,
}: MemoryViewerProps) {
  const { locale, t } = useTranslation()
  const [index, setIndex] = useState(initialIndex)
  const [slideshow, setSlideshow] = useState(false)
  const [favBusy, setFavBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [photoLoaded, setPhotoLoaded] = useState(false)
  const [detail, setDetail] = useState<MemoryWithUrl | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (open) {
      setIndex(initialIndex)
      setSlideshow(false)
    }
  }, [open, initialIndex])

  useEffect(() => {
    if (open && memories.length > 0 && (index < 0 || index >= memories.length)) {
      setIndex(Math.min(Math.max(0, index), memories.length - 1))
    }
  }, [open, index, memories.length])

  const listItem = memories[index]
  const photoSrc = listItem?.media_type === 'photo' ? listItem.media_url : null
  const placeholderSrc =
    listItem?.media_type === 'photo' ? (listItem.thumb_url ?? listItem.media_url) : null

  useLayoutEffect(() => {
    if (!open || !listItem || listItem.media_type !== 'photo' || !photoSrc) {
      setPhotoLoaded(false)
      return
    }
    preloadMemoryNeighbors(memories, index)
    if (isMemoryImageCached(photoSrc)) {
      setPhotoLoaded(true)
      return
    }
    setPhotoLoaded(false)
    let cancelled = false
    void preloadMemoryImage(photoSrc).then(() => {
      if (!cancelled) setPhotoLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [open, index, listItem, photoSrc, memories])

  useEffect(() => {
    if (!open || !listItem) {
      setDetail(null)
      return
    }
    let cancelled = false
    setDetailLoading(true)
    void fetch(`/api/memories/${listItem.id}`)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json.memory) setDetail(json.memory as MemoryWithUrl)
      })
      .catch(() => {
        if (!cancelled) setDetail(listItem)
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })
    return () => { cancelled = true }
  }, [open, listItem])

  const current = detail ?? listItem
  const currentMediaUrl = current?.media_url
  const currentMediaType = current?.media_type

  useEffect(() => {
    if (!open || currentMediaType !== 'photo' || !currentMediaUrl) return
    if (currentMediaUrl !== photoSrc && isMemoryImageCached(currentMediaUrl)) {
      setPhotoLoaded(true)
    }
  }, [open, currentMediaUrl, currentMediaType, photoSrc])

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
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
    }
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return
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
    const prevMemory = { ...current }
    const nextFav = !current.is_favorite
    const optimisticMemory: MemoryWithUrl = { ...current, is_favorite: nextFav }

    // Instant optimistic update (0ms UI latency)
    setDetail(optimisticMemory)
    onFavoriteChange?.(optimisticMemory)
    setFavBusy(true)

    try {
      const res = await fetch(`/api/memories/${current.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_favorite: nextFav }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to update favorite')
      if (json.memory) {
        setDetail((prev) => (prev ? { ...prev, ...json.memory } : (json.memory as MemoryWithUrl)))
        onFavoriteChange?.(json.memory)
      }
    } catch (err: unknown) {
      // Rollback on error
      setDetail(prevMemory)
      onFavoriteChange?.(prevMemory)
      toast.error(err instanceof Error ? err.message : t('common.error'))
    } finally {
      setFavBusy(false)
    }
  }

  const downloadMemory = async () => {
    const memory = current
    if (!memory || downloading) return
    setDownloading(true)
    const toastId = toast.loading(t('memories.downloadPreparing'))
    try {
      const res = await fetch(`/api/memories/${memory.id}/download?direct=1`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.downloadFailed'))
      const a = document.createElement('a')
      a.href = json.url
      a.download = json.filename
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
      toast.success(t('memories.downloadStarted'), { id: toastId })
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.downloadFailed'), { id: toastId })
    } finally {
      setDownloading(false)
    }
  }

  if (!open || !current) return null

  const ago = yearsAgo(current.memory_date)
  const addedLabel = new Date(current.created_at).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const showLocationMap = hasLocationData(current.location_name, current.latitude, current.longitude)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 glass-panel shrink-0 gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">
                {current.title || formatMemoryDate(current.memory_date, locale)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {formatMemoryDate(current.memory_date, locale)}
                {ago > 0 && ` · ${t('memories.yearsAgo', { n: ago })}`}
              </p>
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
              {onShare && (
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => onShare(current)} title={t('memories.share')}>
                  <Share2 className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                disabled={downloading}
                onClick={() => void downloadMemory()}
                title={t('memories.download')}
              >
                <Download className="h-4 w-4" />
              </Button>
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

          <div className="flex-1 relative flex min-h-0 overflow-hidden">
            {hasPrev && !slideshow && (
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full border border-border/60 bg-card/80 backdrop-blur-sm flex items-center justify-center hover:bg-secondary transition-colors"
                aria-label="Previous"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div className="flex-1 flex flex-col lg:flex-row min-h-0">
              <div className="flex-1 min-h-0 flex items-center justify-center bg-secondary/30 p-4 lg:p-6 relative">
                {current.media_type === 'photo' && (
                  <>
                    {placeholderSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={placeholderSrc}
                        alt=""
                        aria-hidden
                        className={cn(
                          'absolute max-h-full max-w-full object-contain rounded-lg transition-opacity duration-300',
                          photoLoaded ? 'opacity-0' : 'opacity-100'
                        )}
                      />
                    )}
                    {!photoLoaded && (
                      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/85 border border-border/60 text-xs text-muted-foreground shadow-sm">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500 shrink-0" />
                        {t('common.loading')}
                      </div>
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={current.media_url}
                      alt={current.title || ''}
                      fetchPriority="high"
                      decoding="async"
                      onLoad={() => setPhotoLoaded(true)}
                      className={cn(
                        'relative max-h-full max-w-full object-contain rounded-lg transition-opacity duration-300',
                        photoLoaded ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                  </>
                )}
                {current.media_type === 'video' && (
                  <video
                    ref={videoRef}
                    key={current.media_url}
                    src={current.media_url}
                    controls
                    autoPlay={slideshow}
                    playsInline
                    className="max-h-full max-w-full rounded-lg bg-black"
                  />
                )}
                {current.media_type === 'audio' && (
                  <div className="w-full max-w-md text-center space-y-6 py-8">
                    <div className="mx-auto h-20 w-20 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                      <Mic className="h-9 w-9 text-indigo-500" />
                    </div>
                    <audio controls autoPlay={slideshow} src={current.media_url} className="w-full" />
                  </div>
                )}
              </div>

              <div className="w-full lg:w-[420px] xl:w-[460px] shrink-0 border-t lg:border-t-0 lg:border-l border-border/60 flex flex-col min-h-0 bg-background">
                <div className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-5 space-y-4">
                  {detailLoading && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {t('common.loading')}
                    </div>
                  )}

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
                  </div>

                  {current.caption && (
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{current.caption}</p>
                  )}

                  {current.story && (
                    <div className="studio-panel p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                        {t('memories.storyLabel')}
                      </p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{current.story}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    {current.author_name && (
                      <p className="flex items-center gap-1.5 col-span-2">
                        <User className="h-3 w-3 shrink-0 text-indigo-500" />
                        {t('memories.addedBy', { name: current.author_name })}
                      </p>
                    )}
                    <p className="flex items-center gap-1.5">
                      <Tag className="h-3 w-3 shrink-0" />
                      {t('memories.uploadedOn', { date: addedLabel })}
                    </p>
                    {ago > 0 && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 shrink-0" />
                        {t('memories.yearsAgo', { n: ago })}
                      </p>
                    )}
                  </div>

                  {showLocationMap && (
                    <LocationMapPreview
                      label={current.location_name}
                      lat={current.latitude}
                      lng={current.longitude}
                      height={140}
                    />
                  )}

                  {(current.tagged_people?.length ?? 0) > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{t('memories.tagPeople')}</p>
                      <div className="flex flex-wrap gap-1">
                        {current.tagged_people!.map((p) => (
                          <Badge key={p.user_id} variant="secondary" className="text-[10px]">
                            {p.user_name || t('memories.someone')}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {(current.search_tags?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {current.search_tags!.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-[10px]">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="shrink-0 border-t border-border/60 p-4 lg:p-5 bg-secondary/20">
                  <MemorySocialPanel memoryId={current.id} />
                </div>
              </div>
            </div>

            {hasNext && !slideshow && (
              <button
                type="button"
                onClick={goNext}
                className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full border border-border/60 bg-card/80 backdrop-blur-sm flex items-center justify-center hover:bg-secondary transition-colors"
                aria-label="Next"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="shrink-0 py-2.5 text-center text-xs text-muted-foreground border-t border-border/40">
            {slideshow && <span className="text-indigo-500 mr-2">{t('memories.slideshowActive')}</span>}
            {index + 1} / {memories.length}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
