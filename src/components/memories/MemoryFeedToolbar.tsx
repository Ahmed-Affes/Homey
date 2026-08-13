'use client'

import {
  Grid3X3,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { MemoryMediaType } from '@/types/database'

type MediaFilter = MemoryMediaType | 'all'
type LayoutMode = 'mosaic' | 'grid'

interface MemoryFeedToolbarProps {
  searchInput: string
  onSearchChange: (v: string) => void
  mediaFilter: MediaFilter
  onMediaFilterChange: (v: MediaFilter) => void
  favoritesOnly: boolean
  onFavoritesOnlyChange: (v: boolean) => void
  hasLocationFilter: boolean
  onHasLocationFilterChange: (v: boolean) => void
  hasCommentsFilter: boolean
  onHasCommentsFilterChange: (v: boolean) => void
  sortOrder: 'newest' | 'oldest'
  onSortOrderChange: (v: 'newest' | 'oldest') => void
  layoutMode: LayoutMode
  onLayoutModeChange: (v: LayoutMode) => void
  taggedUserId: string | null
  onTaggedUserIdChange: (v: string | null) => void
  members: { user_id: string; full_name: string | null }[]
  total: number
  isFiltered: boolean
  onClearFilters: () => void
  showFilters?: boolean
  showFavoritesFilter?: boolean
}

export function MemoryFeedToolbar({
  searchInput,
  onSearchChange,
  mediaFilter,
  onMediaFilterChange,
  favoritesOnly,
  onFavoritesOnlyChange,
  hasLocationFilter,
  onHasLocationFilterChange,
  hasCommentsFilter,
  onHasCommentsFilterChange,
  sortOrder,
  onSortOrderChange,
  layoutMode,
  onLayoutModeChange,
  taggedUserId,
  onTaggedUserIdChange,
  members,
  total,
  isFiltered,
  onClearFilters,
  showFilters = true,
  showFavoritesFilter = true,
}: MemoryFeedToolbarProps) {
  const { t } = useTranslation()

  const mediaFilters: { id: MediaFilter; label: string }[] = [
    { id: 'all', label: t('memories.filterAll') },
    { id: 'photo', label: t('memories.typePhoto') },
    { id: 'video', label: t('memories.typeVideo') },
  ]

  if (!showFilters) return null

  return (
    <div className="studio-panel p-3 sm:p-4 space-y-3">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('memories.searchPlaceholder')}
            className="pl-9 h-9 rounded-xl bg-secondary/30 border-border/60"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {total > 0 && (
            <Badge variant="secondary" className="text-[10px] font-normal hidden sm:inline-flex">
              {t('memories.totalCount', { n: total })}
            </Badge>
          )}
          <div className="flex gap-0.5 p-0.5 rounded-lg bg-secondary/40 border border-border/40">
            <button
              type="button"
              onClick={() => onLayoutModeChange('mosaic')}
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
              onClick={() => onLayoutModeChange('grid')}
              className={cn(
                'p-1.5 rounded-md transition-colors',
                layoutMode === 'grid' ? 'bg-indigo-500/15 text-indigo-500' : 'text-muted-foreground'
              )}
              title={t('memories.layoutGrid')}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-thin">
        <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        {mediaFilters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => onMediaFilterChange(id)}
            className={cn(
              'px-2.5 py-1 rounded-full text-[11px] font-medium border whitespace-nowrap transition-colors',
              mediaFilter === id
                ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                : 'bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground'
            )}
          >
            {label}
          </button>
        ))}
        {showFavoritesFilter && (
        <button
          type="button"
          onClick={() => onFavoritesOnlyChange(!favoritesOnly)}
          className={cn(
            'px-2.5 py-1 rounded-full text-[11px] font-medium border whitespace-nowrap inline-flex items-center gap-1 transition-colors',
            favoritesOnly
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
              : 'bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground'
          )}
        >
          <Star className={cn('h-3 w-3', favoritesOnly && 'fill-current')} />
          {t('memories.favoritesOnly')}
        </button>
        )}
        <button
          type="button"
          onClick={() => onHasLocationFilterChange(!hasLocationFilter)}
          className={cn(
            'px-2.5 py-1 rounded-full text-[11px] font-medium border whitespace-nowrap inline-flex items-center gap-1 transition-colors',
            hasLocationFilter
              ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
              : 'bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground'
          )}
        >
          <MapPin className="h-3 w-3" />
          {t('memories.filterHasLocation')}
        </button>
        <button
          type="button"
          onClick={() => onHasCommentsFilterChange(!hasCommentsFilter)}
          className={cn(
            'px-2.5 py-1 rounded-full text-[11px] font-medium border whitespace-nowrap inline-flex items-center gap-1 transition-colors',
            hasCommentsFilter
              ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
              : 'bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground'
          )}
        >
          <MessageCircle className="h-3 w-3" />
          {t('memories.filterHasComments')}
        </button>
        <button
          type="button"
          onClick={() => onSortOrderChange(sortOrder === 'newest' ? 'oldest' : 'newest')}
          className="px-2.5 py-1 rounded-full text-[11px] font-medium border whitespace-nowrap bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground transition-colors"
        >
          {sortOrder === 'newest' ? t('memories.sortNewest') : t('memories.sortOldest')}
        </button>
        {isFiltered && (
          <Button type="button" variant="ghost" size="sm" className="h-7 text-[11px] gap-1 shrink-0" onClick={onClearFilters}>
            <X className="h-3 w-3" />
            {t('memories.clearFilters')}
          </Button>
        )}
      </div>

      {members.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="text-[10px] text-muted-foreground shrink-0 uppercase tracking-wide">{t('memories.filterByPerson')}</span>
          <button
            type="button"
            onClick={() => onTaggedUserIdChange(null)}
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] border shrink-0',
              !taggedUserId ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400' : 'border-border/60 text-muted-foreground'
            )}
          >
            {t('memories.filterAll')}
          </button>
          {members.map((m) => (
            <button
              key={m.user_id}
              type="button"
              onClick={() => onTaggedUserIdChange(m.user_id)}
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] border shrink-0',
                taggedUserId === m.user_id
                  ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                  : 'border-border/60 text-muted-foreground'
              )}
            >
              {m.full_name?.split(' ')[0] || m.user_id.slice(0, 6)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
