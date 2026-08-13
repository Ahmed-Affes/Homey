'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookHeart,
  CalendarClock,
  Grid3X3,
  Image,
  LayoutGrid,
  Loader2,
  Map,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Shuffle,
  Star,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader, SectionCard } from '@/components/design/cards'
import { EmptyState } from '@/components/design/EmptyState'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { canDeleteContent } from '@/lib/contentPermissions'
import { groupMemoriesByYear } from '@/lib/memories/memoryHelpers'
import { useMemoriesFeed } from '@/lib/memories/useMemoriesFeed'
import { useMemoriesEntriesRealtime } from '@/lib/memories/useMemoriesRealtime'
import { MemoryGrid } from '@/components/memories/MemoryGrid'
import { MemoryMosaicGrid } from '@/components/memories/MemoryMosaicGrid'
import { MemoryFavoritesStrip } from '@/components/memories/MemoryFavoritesStrip'
import { MemoryViewer } from '@/components/memories/MemoryViewer'
import { MemoryUploadDialog } from '@/components/memories/MemoryUploadDialog'
import { MemoryEditDialog } from '@/components/memories/MemoryEditDialog'
import { MemoryAlbumSidebar } from '@/components/memories/MemoryAlbumSidebar'
import { MemoryCreateAlbumDialog } from '@/components/memories/MemoryCreateAlbumDialog'
import { MemoryEditAlbumDialog } from '@/components/memories/MemoryEditAlbumDialog'
import { MemoryAlbumUnlockDialog, getAlbumPassword } from '@/components/memories/MemoryAlbumUnlockDialog'
import { MemoryMapView } from '@/components/memories/MemoryMapView'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import type { MemoryAlbum, MemoryMediaType } from '@/types/database'
import { cn } from '@/lib/utils'

type MediaFilter = MemoryMediaType | 'all'
type TabView = 'photos' | 'map'
type LayoutMode = 'mosaic' | 'grid'

type AlbumListItem = MemoryAlbum & { requires_password?: boolean }

export default function MemoriesPage() {
  const { t, locale } = useTranslation()
  const { userProfile, members, currentHousehold } = useHouseholdStore()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [createAlbumOpen, setCreateAlbumOpen] = useState(false)
  const [editAlbumOpen, setEditAlbumOpen] = useState(false)
  const [editAlbumTarget, setEditAlbumTarget] = useState<AlbumListItem | null>(null)
  const [unlockAlbumOpen, setUnlockAlbumOpen] = useState(false)
  const [unlockAlbumTarget, setUnlockAlbumTarget] = useState<AlbumListItem | null>(null)
  const [albumRefresh, setAlbumRefresh] = useState(0)
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerList, setViewerList] = useState<MemoryWithUrl[]>([])
  const [viewerIndex, setViewerIndex] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<MemoryWithUrl | null>(null)
  const [editTarget, setEditTarget] = useState<MemoryWithUrl | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [filterYear, setFilterYear] = useState<number | null>(null)
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [hasLocationFilter, setHasLocationFilter] = useState(false)
  const [hasCommentsFilter, setHasCommentsFilter] = useState(false)
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [taggedUserId, setTaggedUserId] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [surpriseLoading, setSurpriseLoading] = useState(false)
  const [tab, setTab] = useState<TabView>('photos')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('mosaic')
  const sentinelRef = useRef<HTMLDivElement>(null)

  const albumPassword = selectedAlbumId ? getAlbumPassword(selectedAlbumId) : null

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const handleAlbumLocked = useCallback(() => {
    setUnlockAlbumOpen(true)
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
    fetchMemoryById,
  } = useMemoriesFeed({
    year: filterYear,
    mediaType: mediaFilter === 'all' ? null : mediaFilter,
    search: searchQuery || undefined,
    favoritesOnly,
    albumId: selectedAlbumId,
    albumPassword,
    taggedUserId,
    hasLocation: hasLocationFilter,
    hasComments: hasCommentsFilter,
    sort: sortOrder,
    onAlbumLocked: handleAlbumLocked,
  })

  const userIdRef = useRef(userProfile?.user_id)
  userIdRef.current = userProfile?.user_id

  useMemoriesEntriesRealtime(currentHousehold?.id, {
    onInsert: (id) => {
      void fetchMemoryById(id).then((memory) => {
        if (memory && memory.created_by !== userIdRef.current) addMemory(memory)
      })
    },
    onUpdate: (id) => {
      void fetchMemoryById(id).then((memory) => {
        if (memory) updateMemory(memory)
      })
    },
    onDelete: (id) => {
      removeMemory(id)
    },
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

  const openById = (id: string) => {
    const idx = memories.findIndex((m) => m.id === id)
    if (idx >= 0) openViewer(memories, idx)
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

  const shareMemory = async (memory: MemoryWithUrl) => {
    try {
      const res = await fetch('/api/memories/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memoryId: memory.id, expiresInDays: 7 }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      await navigator.clipboard.writeText(json.link)
      toast.success(t('memories.shareLinkCopied'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.shareFailed'))
    }
  }

  const years = groupMemoriesByYear(memories)
  const todayLabel = new Date().toLocaleDateString(locale, { month: 'long', day: 'numeric' })
  const isFiltered = !!searchQuery || favoritesOnly || mediaFilter !== 'all' || !!taggedUserId || hasLocationFilter || hasCommentsFilter

  const clearFilters = () => {
    setSearchInput('')
    setSearchQuery('')
    setMediaFilter('all')
    setFavoritesOnly(false)
    setHasLocationFilter(false)
    setHasCommentsFilter(false)
    setTaggedUserId(null)
    setFilterYear(null)
  }

  const mediaFilters: { id: MediaFilter; label: string }[] = [
    { id: 'all', label: t('memories.filterAll') },
    { id: 'photo', label: t('memories.typePhoto') },
    { id: 'video', label: t('memories.typeVideo') },
    { id: 'audio', label: t('memories.typeAudio') },
  ]

  const tabs: { id: TabView; label: string; icon: typeof Image }[] = [
    { id: 'photos', label: t('memories.tabPhotos'), icon: Image },
    { id: 'map', label: t('memories.tabMap'), icon: Map },
  ]

  const PhotoGrid = layoutMode === 'mosaic' ? MemoryMosaicGrid : MemoryGrid

  return (
    <PageTransition className="space-y-5 max-w-6xl mx-auto">
      <PageHeader
        badge={t('memories.badge')}
        title={t('memories.title')}
        description={t('memories.description')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="h-9 px-3 rounded-lg gap-2"
              disabled={surpriseLoading || total === 0}
              onClick={() => void surpriseMe()}
            >
              {surpriseLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />}
              {t('memories.surpriseMe')}
            </Button>
            <Button className="teal-btn-primary h-9 px-4 rounded-lg gap-2" onClick={() => setUploadOpen(true)}>
              <Plus className="h-4 w-4" /> {t('memories.addMemory')}
            </Button>
          </div>
        }
      />

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <MemoryAlbumSidebar
          refreshKey={albumRefresh}
          selectedId={selectedAlbumId}
          onSelect={setSelectedAlbumId}
          onCreate={() => setCreateAlbumOpen(true)}
          onEdit={(album) => {
            setEditAlbumTarget(album)
            setEditAlbumOpen(true)
          }}
          onRequestUnlock={(album) => {
            setUnlockAlbumTarget(album)
            setUnlockAlbumOpen(true)
          }}
          className="w-full lg:w-[200px]"
        />

        <div className="space-y-4 min-w-0 flex-1 w-full">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="flex flex-wrap gap-2">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                    tab === id
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                      : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            {tab === 'photos' && (
              <div className="flex gap-1 p-0.5 rounded-lg bg-secondary/40 border border-border/40">
                <button
                  type="button"
                  onClick={() => setLayoutMode('mosaic')}
                  className={cn(
                    'p-1.5 rounded-md transition-colors',
                    layoutMode === 'mosaic' ? 'bg-indigo-500/15 text-indigo-500' : 'text-muted-foreground'
                  )}
                  title={t('memories.layoutMosaic')}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('grid')}
                  className={cn(
                    'p-1.5 rounded-md transition-colors',
                    layoutMode === 'grid' ? 'bg-indigo-500/15 text-indigo-500' : 'text-muted-foreground'
                  )}
                  title={t('memories.layoutGrid')}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {tab === 'photos' && (
            <>
              {!loading && (total > 0 || isFiltered) && (
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder={t('memories.searchPlaceholder')}
                      className="pl-9 h-9 rounded-lg"
                    />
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
                            ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                            : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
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
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
                      )}
                    >
                      <Star className={cn('h-3 w-3', favoritesOnly && 'fill-current')} />
                      {t('memories.favoritesOnly')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasLocationFilter((v) => !v)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1',
                        hasLocationFilter
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                          : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
                      )}
                    >
                      <MapPin className="h-3 w-3" />
                      {t('memories.filterHasLocation')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasCommentsFilter((v) => !v)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1',
                        hasCommentsFilter
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                          : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
                      )}
                    >
                      <MessageCircle className="h-3 w-3" />
                      {t('memories.filterHasComments')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground"
                    >
                      {sortOrder === 'newest' ? t('memories.sortNewest') : t('memories.sortOldest')}
                    </button>
                  </div>
                </div>
              )}

              {members.length > 0 && !loading && (
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-xs text-muted-foreground">{t('memories.filterByPerson')}</span>
                  <button
                    type="button"
                    onClick={() => setTaggedUserId(null)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-xs border',
                      !taggedUserId ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400' : 'border-border/60 text-muted-foreground'
                    )}
                  >
                    {t('memories.filterAll')}
                  </button>
                  {members.map((m) => (
                    <button
                      key={m.user_id}
                      type="button"
                      onClick={() => setTaggedUserId(m.user_id)}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-xs border',
                        taggedUserId === m.user_id
                          ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                          : 'border-border/60 text-muted-foreground'
                      )}
                    >
                      {m.full_name || m.user_id.slice(0, 6)}
                    </button>
                  ))}
                </div>
              )}

              {!loading && total > 0 && (
                <Badge variant="secondary" className="text-xs font-normal">
                  {t('memories.totalCount', { n: total })}
                </Badge>
              )}

              {!loading && !isFiltered && favorites.length > 0 && (
                <MemoryFavoritesStrip memories={favorites} onSelect={(i) => openViewer(favorites, i)} />
              )}

              {!loading && onThisDay.length > 0 && !isFiltered && !selectedAlbumId && (
                <SectionCard
                  title={t('memories.onThisDay')}
                  description={t('memories.onThisDayDesc', { date: todayLabel })}
                  icon={CalendarClock}
                >
                  <MemoryGrid memories={onThisDay} onSelect={(i) => openViewer(onThisDay, i)} />
                </SectionCard>
              )}

              {years.length > 1 && !searchQuery && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFilterYear(null)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border',
                      filterYear === null
                        ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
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
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                          : 'bg-secondary/50 text-muted-foreground border-border/60 hover:text-foreground'
                      )}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              )}

              {loading ? (
                <div className="studio-panel rounded-2xl py-20 flex justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
                </div>
              ) : memories.length === 0 ? (
                <div className="studio-panel rounded-2xl">
                  <EmptyState
                    icon={BookHeart}
                    title={isFiltered ? t('memories.noResultsTitle') : t('memories.emptyTitle')}
                    description={isFiltered ? t('memories.noResultsDesc') : t('memories.emptyDesc')}
                    actionLabel={isFiltered ? t('memories.clearFilters') : t('memories.addMemory')}
                    onAction={() => (isFiltered ? clearFilters() : setUploadOpen(true))}
                    variant="compact"
                  />
                </div>
              ) : (
                <div className="space-y-6">
                  {(filterYear ? [{ year: filterYear, items: memories }] : years).map(({ year, items }) => (
                    <section key={year} className="space-y-3">
                      <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <span className="h-px flex-1 bg-border" />
                        <span className="shrink-0 px-2">{year}</span>
                        <span className="h-px flex-1 bg-border" />
                      </h2>
                      <PhotoGrid memories={items} onSelect={(i) => openViewer(items, i)} />
                    </section>
                  ))}
                  <div ref={sentinelRef} className="py-4 flex justify-center min-h-[2rem]">
                    {loadingMore && <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />}
                    {!hasMore && memories.length > 0 && (
                      <p className="text-xs text-muted-foreground">{t('memories.endOfAlbum')}</p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'map' && <MemoryMapView onSelect={openById} />}
        </div>
      </div>

      <MemoryUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={(m) => { addMemory(m); setAlbumRefresh((n) => n + 1) }}
        onBulkUploaded={(items) => { addMemories(items); setAlbumRefresh((n) => n + 1) }}
        albumId={selectedAlbumId}
      />

      <MemoryCreateAlbumDialog
        open={createAlbumOpen}
        onOpenChange={setCreateAlbumOpen}
        onCreated={() => setAlbumRefresh((n) => n + 1)}
      />

      <MemoryEditAlbumDialog
        album={editAlbumTarget}
        open={editAlbumOpen}
        onOpenChange={setEditAlbumOpen}
        onSaved={() => setAlbumRefresh((n) => n + 1)}
        onDeleted={() => {
          setSelectedAlbumId(null)
          setAlbumRefresh((n) => n + 1)
          void refresh()
        }}
      />

      <MemoryAlbumUnlockDialog
        albumId={unlockAlbumTarget?.id ?? selectedAlbumId}
        albumName={unlockAlbumTarget?.name}
        open={unlockAlbumOpen}
        onOpenChange={setUnlockAlbumOpen}
        onUnlocked={(id) => {
          setSelectedAlbumId(id)
          void refresh()
        }}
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
        onShare={(m) => void shareMemory(m)}
      />

      <MemoryEditDialog
        memory={editTarget}
        open={!!editTarget}
        onOpenChange={(o) => !o && setEditTarget(null)}
        members={members}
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
