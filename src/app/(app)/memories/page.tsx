'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BookHeart, CalendarClock, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { EmptyState } from '@/components/design/EmptyState'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { canDeleteContent } from '@/lib/contentPermissions'
import { groupMemoriesByYear } from '@/lib/memories/memoryHelpers'
import { useMemoriesFeed } from '@/lib/memories/useMemoriesFeed'
import { MemoryGrid } from '@/components/memories/MemoryGrid'
import { MemoryViewer } from '@/components/memories/MemoryViewer'
import { MemoryUploadDialog } from '@/components/memories/MemoryUploadDialog'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { cn } from '@/lib/utils'

export default function MemoriesPage() {
  const { t, locale } = useTranslation()
  const { userProfile } = useHouseholdStore()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerList, setViewerList] = useState<MemoryWithUrl[]>([])
  const [viewerIndex, setViewerIndex] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<MemoryWithUrl | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [filterYear, setFilterYear] = useState<number | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const {
    memories,
    onThisDay,
    total,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    addMemory,
    removeMemory,
    refresh,
  } = useMemoriesFeed({ year: filterYear })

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

  const canDelete = useCallback(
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

  const years = groupMemoriesByYear(memories)
  const todayLabel = new Date().toLocaleDateString(locale, { month: 'long', day: 'numeric' })

  return (
    <PageTransition className="memory-album space-y-6 max-w-6xl mx-auto">
      <header className="memory-album-header rounded-2xl p-6 md:p-8 border border-amber-900/15 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-amber-800/60 font-serif mb-2">
              {t('memories.badge')}
            </p>
            <h1 className="font-serif text-3xl md:text-4xl text-amber-950 tracking-tight">
              {t('memories.title')}
            </h1>
            <p className="text-sm text-amber-900/65 mt-2 max-w-xl leading-relaxed">
              {t('memories.description')}
            </p>
          </div>
          <Button className="memory-album-btn gap-2 shrink-0" onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" /> {t('memories.addMemory')}
          </Button>
        </div>
        {!loading && total > 0 && (
          <p className="text-xs text-amber-900/50 mt-4 font-serif">
            {t('memories.totalCount', { n: total })}
          </p>
        )}
      </header>

      {!loading && onThisDay.length > 0 && (
        <section className="memory-on-this-day rounded-2xl p-5 md:p-6 border border-amber-800/20">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="h-5 w-5 text-amber-800" />
            <div>
              <h2 className="font-serif text-xl text-amber-950">{t('memories.onThisDay')}</h2>
              <p className="text-xs text-amber-900/55">{t('memories.onThisDayDesc', { date: todayLabel })}</p>
            </div>
          </div>
          <MemoryGrid
            memories={onThisDay}
            onSelect={(i) => openViewer(onThisDay, i)}
          />
        </section>
      )}

      {years.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterYear(null)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-serif border transition-colors',
              filterYear === null
                ? 'bg-amber-900 text-amber-50 border-amber-900'
                : 'bg-transparent text-amber-900/70 border-amber-900/20 hover:border-amber-900/40'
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
                'px-3 py-1.5 rounded-full text-xs font-serif border transition-colors',
                filterYear === year
                  ? 'bg-amber-900 text-amber-50 border-amber-900'
                  : 'bg-transparent text-amber-900/70 border-amber-900/20 hover:border-amber-900/40'
              )}
            >
              {year}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-amber-800/50" />
        </div>
      ) : memories.length === 0 ? (
        <div className="memory-album-panel rounded-2xl">
          <EmptyState
            icon={BookHeart}
            title={t('memories.emptyTitle')}
            description={t('memories.emptyDesc')}
            actionLabel={t('memories.addMemory')}
            onAction={() => setUploadOpen(true)}
            variant="compact"
          />
        </div>
      ) : (
        <div className="space-y-8">
          {(filterYear ? [{ year: filterYear, items: memories }] : years).map(({ year, items }) => (
            <section key={year}>
              <h2 className="font-serif text-2xl text-amber-950 mb-4 pb-2 border-b border-amber-900/15">
                {year}
              </h2>
              <MemoryGrid
                memories={items}
                onSelect={(i) => openViewer(items, i)}
              />
            </section>
          ))}
          <div ref={sentinelRef} className="py-4 flex justify-center min-h-[2rem]">
            {loadingMore && <Loader2 className="h-5 w-5 animate-spin text-amber-800/50" />}
            {!hasMore && memories.length > 0 && (
              <p className="text-xs text-amber-900/45 font-serif">{t('memories.endOfAlbum')}</p>
            )}
          </div>
        </div>
      )}

      <MemoryUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={(m) => { addMemory(m); void refresh() }}
      />

      <MemoryViewer
        memories={viewerList}
        initialIndex={viewerIndex}
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        canDelete={canDelete}
        onDelete={(m) => setDeleteTarget(m)}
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
