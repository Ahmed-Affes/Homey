'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  BookHeart,
  CalendarClock,
  Loader2,
  Plus,
  Shuffle,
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
import { MemoryLibraryRail, type LibraryView } from '@/components/memories/MemoryLibraryRail'
import { MemoryFeedContext } from '@/components/memories/MemoryFeedContext'
import { MemoryFeedToolbar } from '@/components/memories/MemoryFeedToolbar'
import { MemoryViewer } from '@/components/memories/MemoryViewer'
import { MemoryUploadDialog } from '@/components/memories/MemoryUploadDialog'
import { MemoryEditDialog } from '@/components/memories/MemoryEditDialog'
import { MemoryCreateAlbumDialog } from '@/components/memories/MemoryCreateAlbumDialog'
import { MemoryEditAlbumDialog } from '@/components/memories/MemoryEditAlbumDialog'
import { MemoryAlbumUnlockDialog, getAlbumPassword } from '@/components/memories/MemoryAlbumUnlockDialog'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { preloadMemoryNeighbors } from '@/lib/memories/memoryImagePreload'
import type { MemoryAlbum, MemoryMediaType } from '@/types/database'
import { cn } from '@/lib/utils'

type MediaFilter = MemoryMediaType | 'all'
type LayoutMode = 'mosaic' | 'grid'

type AlbumListItem = MemoryAlbum & { requires_password?: boolean }

export default function MemoriesPage() {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { userProfile, members, currentHousehold } = useHouseholdStore()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [createAlbumOpen, setCreateAlbumOpen] = useState(false)
  const [editAlbumOpen, setEditAlbumOpen] = useState(false)
  const [editAlbumTarget, setEditAlbumTarget] = useState<AlbumListItem | null>(null)
  const [deleteAlbumTarget, setDeleteAlbumTarget] = useState<AlbumListItem | null>(null)
  const [deletingAlbum, setDeletingAlbum] = useState(false)
  const [unlockAlbumOpen, setUnlockAlbumOpen] = useState(false)
  const [unlockAlbumTarget, setUnlockAlbumTarget] = useState<AlbumListItem | null>(null)
  const [albumRefresh, setAlbumRefresh] = useState(0)
  const [libraryView, setLibraryView] = useState<LibraryView>({ type: 'all' })
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerList, setViewerList] = useState<MemoryWithUrl[]>([])
  const [viewerIndex, setViewerIndex] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<MemoryWithUrl | null>(null)
  const [editTarget, setEditTarget] = useState<MemoryWithUrl | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [filterYear, setFilterYear] = useState<number | null>(null)
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all')
  const [hasLocationFilter, setHasLocationFilter] = useState(false)
  const [hasCommentsFilter, setHasCommentsFilter] = useState(false)
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [taggedUserId, setTaggedUserId] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [surpriseLoading, setSurpriseLoading] = useState(false)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('mosaic')
  const sentinelRef = useRef<HTMLDivElement>(null)

  const selectedAlbumId = libraryView.type === 'album' ? libraryView.id : null
  const favoritedBy = libraryView.type === 'favorites' ? libraryView.userId : null
  const inFavoritesView = libraryView.type === 'favorites'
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
    favoritesOnly: inFavoritesView,
    favoritedBy: favoritedBy ?? undefined,
    albumId: selectedAlbumId,
    albumPassword,
    taggedUserId,
    hasLocation: hasLocationFilter,
    hasComments: hasCommentsFilter,
    sort: sortOrder,
    onAlbumLocked: handleAlbumLocked,
  })

  const memoryIdParam = searchParams.get('memory')

  useEffect(() => {
    if (!memoryIdParam) return
    void (async () => {
      const memory = await fetchMemoryById(memoryIdParam)
      if (memory) {
        setViewerList([memory])
        setViewerIndex(0)
        setViewerOpen(true)
        router.replace('/memories', { scroll: false })
      }
    })()
  }, [memoryIdParam, fetchMemoryById, router])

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
    if (!list.length || index < 0 || index >= list.length) return
    preloadMemoryNeighbors(list, index)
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

  const confirmDeleteAlbum = async () => {
    if (!deleteAlbumTarget) return
    setDeletingAlbum(true)
    try {
      const res = await fetch(`/api/memories/albums/${deleteAlbumTarget.id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.albumDeleteFailed'))
      if (libraryView.type === 'album' && libraryView.id === deleteAlbumTarget.id) {
        setLibraryView({ type: 'all' })
      }
      setAlbumRefresh((n) => n + 1)
      void refresh()
      toast.success(t('memories.albumDeleted'))
      setDeleteAlbumTarget(null)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.albumDeleteFailed'))
    } finally {
      setDeletingAlbum(false)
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
  const isSecondaryFiltered = !!searchQuery || mediaFilter !== 'all' || !!taggedUserId || hasLocationFilter || hasCommentsFilter
  const showEmptyFiltered = isSecondaryFiltered || libraryView.type !== 'all'

  const isBrowsingAll = libraryView.type === 'all' && !isSecondaryFiltered

  const clearFilters = () => {
    setSearchInput('')
    setSearchQuery('')
    setMediaFilter('all')
    setHasLocationFilter(false)
    setHasCommentsFilter(false)
    setTaggedUserId(null)
    setFilterYear(null)
  }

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

      <MemoryLibraryRail
        view={libraryView}
        onViewChange={setLibraryView}
        refreshKey={albumRefresh}
        onCreateAlbum={() => setCreateAlbumOpen(true)}
        onEditAlbum={(album) => {
          setEditAlbumTarget(album)
          setEditAlbumOpen(true)
        }}
        onDeleteAlbum={(album) => setDeleteAlbumTarget(album)}
        onRequestUnlock={(album) => {
          setUnlockAlbumTarget(album)
          setUnlockAlbumOpen(true)
        }}
      />

      <div className="space-y-4 min-w-0 w-full">
          {!loading && (total > 0 || isSecondaryFiltered || libraryView.type !== 'all') && (
            <>
            <MemoryFeedContext
              view={libraryView}
              total={total}
              members={members}
              currentUserId={userProfile?.user_id}
            />
            <MemoryFeedToolbar
              searchInput={searchInput}
              onSearchChange={setSearchInput}
              mediaFilter={mediaFilter}
              onMediaFilterChange={setMediaFilter}
              favoritesOnly={false}
              onFavoritesOnlyChange={() => {}}
              hasLocationFilter={hasLocationFilter}
              onHasLocationFilterChange={setHasLocationFilter}
              hasCommentsFilter={hasCommentsFilter}
              onHasCommentsFilterChange={setHasCommentsFilter}
              sortOrder={sortOrder}
              onSortOrderChange={setSortOrder}
              layoutMode={layoutMode}
              onLayoutModeChange={setLayoutMode}
              taggedUserId={taggedUserId}
              onTaggedUserIdChange={setTaggedUserId}
              members={members}
              total={total}
              isFiltered={isSecondaryFiltered}
              onClearFilters={clearFilters}
              showFavoritesFilter={false}
            />
            </>
          )}

          {!loading && onThisDay.length > 0 && isBrowsingAll && (
            <SectionCard
              title={t('memories.onThisDay')}
              description={t('memories.onThisDayDesc', { date: todayLabel })}
              icon={CalendarClock}
            >
              <MemoryGrid memories={onThisDay} onSelect={(i) => openViewer(onThisDay, i)} />
            </SectionCard>
          )}

          {years.length > 1 && !searchQuery && !loading && (
            <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-secondary/30 border border-border/50">
              <button
                type="button"
                onClick={() => setFilterYear(null)}
                className={cn(
                  'px-3 py-1 rounded-lg text-[11px] font-medium transition-colors border',
                  filterYear === null
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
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
                    'px-3 py-1 rounded-lg text-[11px] font-medium transition-colors border',
                    filterYear === year
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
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
                    title={showEmptyFiltered ? t('memories.noResultsTitle') : t('memories.emptyTitle')}
                    description={
                      libraryView.type === 'favorites'
                        ? t('memories.emptyFavoritesDesc')
                        : showEmptyFiltered
                          ? t('memories.noResultsDesc')
                          : t('memories.emptyDesc')
                    }
                    actionLabel={showEmptyFiltered && libraryView.type === 'all' ? t('memories.clearFilters') : t('memories.addMemory')}
                    onAction={() => (showEmptyFiltered && libraryView.type === 'all' ? clearFilters() : setUploadOpen(true))}
                    variant="compact"
                  />
                </div>
              ) : (
                <div className="studio-panel rounded-2xl p-3 sm:p-4 space-y-6">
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
          setLibraryView({ type: 'all' })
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
          setLibraryView({ type: 'album', id })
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
          setAlbumRefresh((n) => n + 1)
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
        open={!!deleteAlbumTarget}
        onOpenChange={(o) => !o && setDeleteAlbumTarget(null)}
        title={t('memories.deleteAlbumTitle')}
        description={t('memories.deleteAlbumConfirm')}
        confirmLabel={t('common.delete')}
        onConfirm={() => void confirmDeleteAlbum()}
        loading={deletingAlbum}
        variant="destructive"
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
