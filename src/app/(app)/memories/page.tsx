'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BookHeart, CalendarClock, Grid3X3, Loader2, Search, Star, Timeline } from 'lucide-react'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { EmptyState } from '@/components/design/EmptyState'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { canDeleteContent } from '@/lib/contentPermissions'
import { groupMemoriesByYear } from '@/lib/memories/memoryHelpers'
import { useMemoriesFeed } from '@/lib/memories/useMemoriesFeed'
import { MemoryHero } from '@/components/memories/MemoryHero'
import { MemoryReelStrip } from '@/components/memories/MemoryReelStrip'
import { MemoryMosaicGrid } from '@/components/memories/MemoryMosaicGrid'
import { MemoryTimelineView } from '@/components/memories/MemoryTimelineView'
import { MemoryGrid } from '@/components/memories/MemoryGrid'
import { MemoryViewer } from '@/components/memories/MemoryViewer'
import { MemoryUploadDialog } from '@/components/memories/MemoryUploadDialog'
import { MemoryEditDialog } from '@/components/memories/MemoryEditDialog'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/input'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import type { MemoryMediaType } from '@/types/database'
import { cn } from '@/lib/utils'

type MediaFilter = MemoryMediaType | 'all'
type ViewMode = 'mosaic' | 'timeline'

type AlbumStats = {
  total: number
  favorites: number
  photos: number
  videos: number
  yearSpan: number
  oldestYear: number | null
  newestYear: number | null
}

export default function MemoriesPage() {
  const { t, locale } = useTranslation()
  const { userProfile } = useHouseholdStore()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerList, setViewerList] = useState<MemoryWithUrl[]>([])
  const [viewerIndex, setViewerIndex] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<MemoryWithUrl | null>(null)
  const [editTarget, setEditTarget] = useState<MemoryWithUrl | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [filterYear, setFilterYear] = useState<number | null>(null)
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [surpriseLoading, setSurpriseLoading] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('mosaic')
  const [stats, setStats] = useState<AlbumStats | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    void fetch('/api/memories/stats')
      .then((r) => r.json())
      .then((data) => {
        if (data.total !== undefined) setStats(data)
      })
      .catch(() => {})
  }, [])

  const {
    memories,
    onThisDay,
    favorites,
    total,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    addMemory,
    addMemories,
    removeMemory,
    updateMemory,
    refresh,
  } = useMemoriesFeed({
    year: filterYear,
    mediaType: mediaFilter === 'all' ? null : mediaFilter,
    search: searchQuery || undefined,
    favoritesOnly,
  })

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore) return
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) void loadMore() },
      { rootMargin: '240px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadMore])

  const openViewer = (list: MemoryWithUrl[], index: number) => {
    setViewerList(list)
    setViewerIndex(index)
    setViewerOpen(true)
  }

  const canManage = useCallback(
    (memory: MemoryWithUrl) =>
      canDeleteContent(memory.created_by, userProfile?.user_id, userProfile?.role),
    [userProfile]
  )

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/memories/${deleteTarget.id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.deleteFailed'))
      removeMemory(deleteTarget.id)
      setViewerOpen(false)
      setDeleteTarget(null)
      toast.success(t('memories.deleted'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  const surpriseMe = async () => {
    setSurpriseLoading(true)
    try {
      const res = await fetch('/api/memories/random')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.surpriseFailed'))
      openViewer([json.memory], 0)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.surpriseFailed'))
    } finally {
      setSurpriseLoading(false)
    }
  }

  const years = groupMemoriesByYear(memories)
  const todayLabel = new Date().toLocaleDateString(locale, { month: 'long', day: 'numeric' })
  const reelMemories = memories.slice(0, 16)
  const heroHighlights = favorites.length > 0 ? favorites.slice(0, 5) : memories.slice(0, 5)
  const displayStats = stats ? { ...stats, total: stats.total || total } : total > 0 ? { total, favorites: favorites.length, photos: 0, videos: 0, yearSpan: 0, oldestYear: null, newestYear: null } : null
  const isFiltered = !!searchQuery || favoritesOnly || mediaFilter !== 'all'

  const mediaFilters: { id: MediaFilter; label: string }[] = [
    { id: 'all', label: t('memories.filterAll') },
    { id: 'photo', label: t('memories.typePhoto') },
    { id: 'video', label: t('memories.typeVideo') },
    { id: 'audio', label: t('memories.typeAudio') },
  ]

  return (
    <PageTransition className="album-cinema space-y-6 max-w-6xl mx-auto">
      <MemoryHero
        stats={displayStats}
        highlights={heroHighlights}
        onImport={() => setUploadOpen(true)}
        onSurprise={() => void surpriseMe()}
        surpriseLoading={surpriseLoading}
      />

      {!loading && total > 0 && (
        <div className="album-toolbar p-3 md:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('memories.searchPlaceholder')}
                className="pl-9 h-9 rounded-lg bg-background/50 border-amber-500/10 focus-visible:ring-amber-500/30"
              />
            </div>
            <div className="album-view-toggle flex gap-1 p-1 rounded-lg bg-secondary/40 border border-border/40 shrink-0">
              <button
                type="button"
                data-active={viewMode === 'mosaic'}
                onClick={() => setViewMode('mosaic')}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-transparent transition-colors',
                  viewMode === 'mosaic' ? 'text-amber-400' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                {t('memories.viewMosaic')}
              </button>
              <button
                type="button"
                data-active={viewMode === 'timeline'}
                onClick={() => setViewMode('timeline')}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-transparent transition-colors',
                  viewMode === 'timeline' ? 'text-amber-400' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Timeline className="h-3.5 w-3.5" />
                {t('memories.viewTimeline')}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {mediaFilters.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMediaFilter(id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                  mediaFilter === id
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-background/30 text-muted-foreground border-border/50 hover:text-foreground'
                )}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1',
                favoritesOnly
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-background/30 text-muted-foreground border-border/50 hover:text-foreground'
              )}
            >
              <Star className={cn('h-3 w-3', favoritesOnly && 'fill-current')} />
              {t('memories.favoritesOnly')}
            </button>
          </div>
        </div>
      )}

      {!loading && !isFiltered && reelMemories.length > 0 && (
        <MemoryReelStrip
          memories={reelMemories}
          onSelect={(i) => openViewer(reelMemories, i)}
        />
      )}

      {!loading && !favoritesOnly && !searchQuery && favorites.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
            <h2 className="text-sm font-semibold text-foreground">{t('memories.familyFavorites')}</h2>
            <span className="text-xs text-muted-foreground">{t('memories.familyFavoritesDesc')}</span>
          </div>
          <MemoryMosaicGrid
            memories={favorites.slice(0, 8)}
            onSelect={(i) => openViewer(favorites, i)}
          />
        </section>
      )}

      {!loading && onThisDay.length > 0 && !favoritesOnly && !searchQuery && (
        <section className="space-y-3 rounded-2xl border border-indigo-500/15 bg-gradient-to-br from-indigo-500/5 via-transparent to-violet-500/5 p-4 md:p-5">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t('memories.onThisDay')}</h2>
              <p className="text-xs text-muted-foreground">{t('memories.onThisDayDesc', { date: todayLabel })}</p>
            </div>
          </div>
          <MemoryGrid memories={onThisDay} onSelect={(i) => openViewer(onThisDay, i)} />
        </section>
      )}

      {years.length > 1 && !searchQuery && viewMode === 'mosaic' && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterYear(null)}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border',
              filterYear === null
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
            )}
          >
            {t('memories.allYears')}
          </button>
          {years.map(({ year }) => (
            <button
              key={year}
              type="button"
              onClick={() => setFilterYear(year)}
              className={cn(
                'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border',
                filterYear === year
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
              )}
            >
              {year}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="album-hero rounded-3xl py-24 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
        </div>
      ) : memories.length === 0 ? (
        <div className="album-hero rounded-3xl">
          <EmptyState
            icon={BookHeart}
            title={searchQuery || favoritesOnly ? t('memories.noResultsTitle') : t('memories.emptyTitle')}
            description={searchQuery || favoritesOnly ? t('memories.noResultsDesc') : t('memories.emptyDesc')}
            actionLabel={t('memories.addMemory')}
            onAction={() => setUploadOpen(true)}
            variant="compact"
          />
        </div>
      ) : viewMode === 'timeline' ? (
        <MemoryTimelineView memories={memories} onSelect={(i) => openViewer(memories, i)} />
      ) : (
        <div className="space-y-8">
          {(filterYear ? [{ year: filterYear, items: memories }] : years).map(({ year, items }) => (
            <section key={year} className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="album-chapter-marker" />
                <h2 className="text-xl font-semibold text-foreground tracking-tight">{year}</h2>
                <span className="h-px flex-1 bg-gradient-to-r from-amber-500/20 to-transparent" />
                <span className="text-xs text-muted-foreground">{t('memories.chapterCount', { n: items.length })}</span>
              </div>
              <MemoryMosaicGrid memories={items} onSelect={(i) => openViewer(items, i)} />
            </section>
          ))}
          <div ref={sentinelRef} className="py-4 flex justify-center min-h-[2rem]">
            {loadingMore && <Loader2 className="h-5 w-5 animate-spin text-amber-500" />}
            {!hasMore && memories.length > 0 && (
              <p className="text-xs text-muted-foreground tracking-widest uppercase">{t('memories.endOfAlbum')}</p>
            )}
          </div>
        </div>
      )}

      <MemoryUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={(m) => { addMemory(m); void refresh() }}
        onBulkUploaded={(items) => { addMemories(items); void refresh() }}
      />

      <MemoryViewer
        memories={viewerList}
        initialIndex={viewerIndex}
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        canDelete={canManage}
        canEdit={canManage}
        onDelete={(m) => setDeleteTarget(m)}
        onEdit={(m) => setEditTarget(m)}
        onFavoriteChange={(m) => {
          updateMemory(m)
          setViewerList((list) => list.map((item) => (item.id === m.id ? m : item)))
        }}
        cinematic
      />

      <MemoryEditDialog
        memory={editTarget}
        open={!!editTarget}
        onOpenChange={(o) => !o && setEditTarget(null)}
        onSaved={(m) => {
          updateMemory(m)
          setViewerList((list) => list.map((item) => (item.id === m.id ? m : item)))
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={t('memories.deleteTitle')}
        description={t('memories.deleteConfirm')}
        confirmLabel={t('common.delete')}
        onConfirm={() => void confirmDelete()}
        loading={deleting}
        variant="destructive"
      />
    </PageTransition>
  )
}
