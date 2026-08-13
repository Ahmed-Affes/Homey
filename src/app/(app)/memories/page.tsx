'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BookHeart, CalendarClock, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader, SectionCard } from '@/components/design/cards'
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
import { Badge } from '@/components/ui/badge'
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
    addMemories,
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
    <PageTransition className="space-y-5 max-w-6xl mx-auto">
      <PageHeader
        badge={t('memories.badge')}
        title={t('memories.title')}
        description={t('memories.description')}
        actions={
          <Button className="teal-btn-primary h-9 px-4 rounded-lg gap-2" onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" /> {t('memories.addMemory')}
          </Button>
        }
      />

      {!loading && total > 0 && (
        <Badge variant="secondary" className="text-xs font-normal">
          {t('memories.totalCount', { n: total })}
        </Badge>
      )}

      {!loading && onThisDay.length > 0 && (
        <SectionCard
          title={t('memories.onThisDay')}
          description={t('memories.onThisDayDesc', { date: todayLabel })}
          icon={CalendarClock}
          className="border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 via-transparent to-violet-500/5"
        >
          <MemoryGrid memories={onThisDay} onSelect={(i) => openViewer(onThisDay, i)} />
        </SectionCard>
      )}

      {years.length > 1 && (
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
            title={t('memories.emptyTitle')}
            description={t('memories.emptyDesc')}
            actionLabel={t('memories.addMemory')}
            onAction={() => setUploadOpen(true)}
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
              <MemoryGrid memories={items} onSelect={(i) => openViewer(items, i)} />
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
