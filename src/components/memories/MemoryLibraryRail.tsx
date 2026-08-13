'use client'

import {
  ChevronDown,
  Folder,
  FolderPlus,
  Images,
  Lock,
  MoreHorizontal,
  Pencil,
  Star,
  Trash2,
  Users,
} from 'lucide-react'
import { isParent } from '@/lib/roles'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { useAlbumsRealtime } from '@/lib/memories/useMemoriesRealtime'
import { getAlbumPassword } from '@/components/memories/MemoryAlbumUnlockDialog'
import type { MemoryAlbum } from '@/types/database'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

type AlbumListItem = MemoryAlbum & { requires_password?: boolean; item_count?: number }

type FavoriteShelf = { userId: string; name: string; isMe: boolean; total: number }

export type LibraryView =
  | { type: 'all' }
  | { type: 'favorites'; userId: string }
  | { type: 'album'; id: string }

function albumFromPayload(row: Record<string, unknown>): AlbumListItem {
  const { password_hash: _, ...rest } = row
  return {
    ...(rest as unknown as MemoryAlbum),
    requires_password: row.visibility === 'password',
  }
}

interface MemoryLibraryRailProps {
  view: LibraryView
  onViewChange: (view: LibraryView) => void
  refreshKey?: number
  onCreateAlbum: () => void
  onEditAlbum: (album: AlbumListItem) => void
  onDeleteAlbum: (album: AlbumListItem) => void
  onRequestUnlock: (album: AlbumListItem) => void
  className?: string
}

export function MemoryLibraryRail({
  view,
  onViewChange,
  refreshKey = 0,
  onCreateAlbum,
  onEditAlbum,
  onDeleteAlbum,
  onRequestUnlock,
  className,
}: MemoryLibraryRailProps) {
  const { t } = useTranslation()
  const { userProfile, currentHousehold } = useHouseholdStore()
  const [albums, setAlbums] = useState<AlbumListItem[]>([])
  const [favoriteShelves, setFavoriteShelves] = useState<FavoriteShelf[]>([])
  const [loadingAlbums, setLoadingAlbums] = useState(true)
  const viewRef = useRef(view)
  viewRef.current = view

  const loadAlbums = useCallback(async (silent = false) => {
    if (!silent) setLoadingAlbums(true)
    try {
      const res = await fetch('/api/memories/albums')
      const json = await res.json()
      setAlbums(json.albums ?? [])
    } finally {
      if (!silent) setLoadingAlbums(false)
    }
  }, [])

  const loadFavoriteCounts = useCallback(async () => {
    try {
      const res = await fetch('/api/memories/favorites/counts')
      if (!res.ok) return
      const json = await res.json()
      setFavoriteShelves(json.shelves ?? [])
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    void loadAlbums()
    void loadFavoriteCounts()
  }, [loadAlbums, loadFavoriteCounts, refreshKey])

  useAlbumsRealtime(currentHousehold?.id, {
    onAlbumChange: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      if (payload.eventType === 'INSERT' && payload.new) {
        const album = albumFromPayload(payload.new as Record<string, unknown>)
        setAlbums((prev) => {
          if (prev.some((a) => a.id === album.id)) return prev
          return [{ ...album, item_count: 0 }, ...prev]
        })
        return
      }
      if (payload.eventType === 'UPDATE' && payload.new) {
        const album = albumFromPayload(payload.new as Record<string, unknown>)
        setAlbums((prev) => prev.map((a) => (a.id === album.id ? { ...a, ...album } : a)))
        return
      }
      if (payload.eventType === 'DELETE' && payload.old) {
        const id = String(payload.old.id)
        setAlbums((prev) => prev.filter((a) => a.id !== id))
        if (viewRef.current.type === 'album' && viewRef.current.id === id) {
          onViewChange({ type: 'all' })
        }
      }
    },
    onItemsChange: () => { void loadAlbums(true) },
  })

  const canManageAlbum = (album: AlbumListItem) =>
    album.created_by === userProfile?.user_id || isParent(userProfile?.role)

  const handleSelectAlbum = (album: AlbumListItem) => {
    const isOwner = canManageAlbum(album)
    if (album.visibility === 'password' && !isOwner && !getAlbumPassword(album.id)) {
      onRequestUnlock(album)
      return
    }
    onViewChange({ type: 'album', id: album.id })
  }

  const selectedAlbumId = view.type === 'album' ? view.id : null
  const myShelf = favoriteShelves.find((s) => s.isMe)
  const otherShelves = favoriteShelves.filter((s) => !s.isMe)
  const activeOtherShelf =
    view.type === 'favorites' ? otherShelves.find((s) => s.userId === view.userId) : null

  const sourceActive = (kind: 'all' | 'favorites', userId?: string) => {
    if (kind === 'all') return view.type === 'all'
    return view.type === 'favorites' && view.userId === userId
  }

  const sourceTabClass = (active: boolean, accent?: 'amber') =>
    cn(
      'inline-flex items-center justify-center gap-1.5 h-8 px-3 sm:px-4 rounded-lg text-xs font-medium transition-all whitespace-nowrap',
      active && accent === 'amber'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 shadow-sm'
        : active
          ? 'bg-background text-foreground shadow-sm ring-1 ring-border/50'
          : 'text-muted-foreground hover:text-foreground'
    )

  const albumChipClass = (active: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 h-8 pl-2 pr-2.5 rounded-lg text-xs font-medium border transition-all shrink-0 max-w-[11rem]',
      active
        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm shadow-indigo-500/20'
        : 'bg-background/50 text-muted-foreground border-border/50 hover:text-foreground hover:border-indigo-500/25 hover:bg-background/80'
    )

  return (
    <div
      className={cn(
        'rounded-2xl border border-border/50 overflow-hidden',
        'bg-gradient-to-br from-secondary/30 via-background/90 to-indigo-500/[0.05]',
        'shadow-sm shadow-black/5',
        className
      )}
    >
      {/* Source switcher — segmented control */}
      <div className="flex flex-wrap items-center gap-2 p-2 sm:p-2.5 border-b border-border/40 bg-secondary/20">
        <div className="inline-flex items-center p-1 rounded-xl bg-background/60 border border-border/40 shadow-inner min-w-0 max-w-full overflow-x-auto scrollbar-thin">
          <button
            type="button"
            onClick={() => onViewChange({ type: 'all' })}
            className={sourceTabClass(sourceActive('all'))}
          >
            <Images className="h-3.5 w-3.5 shrink-0 opacity-80" />
            {t('memories.allPhotos')}
          </button>

          {myShelf && (
            <button
              type="button"
              onClick={() => onViewChange({ type: 'favorites', userId: myShelf.userId })}
              className={sourceTabClass(sourceActive('favorites', myShelf.userId), 'amber')}
            >
              <Star className={cn('h-3.5 w-3.5 shrink-0', sourceActive('favorites', myShelf.userId) && 'fill-current')} />
              {t('memories.myPicks')}
              <span className="text-[10px] tabular-nums opacity-70">{myShelf.total}</span>
            </button>
          )}

          {otherShelves.length === 1 && (
            <button
              type="button"
              onClick={() => onViewChange({ type: 'favorites', userId: otherShelves[0].userId })}
              className={sourceTabClass(sourceActive('favorites', otherShelves[0].userId), 'amber')}
            >
              <Star className="h-3.5 w-3.5 shrink-0" />
              {otherShelves[0].name}
              <span className="text-[10px] tabular-nums opacity-70">{otherShelves[0].total}</span>
            </button>
          )}

          {otherShelves.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className={sourceTabClass(!!activeOtherShelf, 'amber')}
              >
                <Star className={cn('h-3.5 w-3.5 shrink-0', activeOtherShelf && 'fill-current')} />
                {activeOtherShelf ? activeOtherShelf.name : t('memories.familyPicks')}
                <ChevronDown className="h-3 w-3 opacity-60" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                {otherShelves.map((shelf) => (
                  <DropdownMenuItem
                    key={shelf.userId}
                    onClick={() => onViewChange({ type: 'favorites', userId: shelf.userId })}
                  >
                    <Star className="h-3.5 w-3.5 mr-2 text-amber-500" />
                    {shelf.name}
                    <span className="ml-auto text-[10px] text-muted-foreground tabular-nums">{shelf.total}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Albums strip */}
      <div className="flex items-stretch gap-2 p-2 sm:p-2.5 min-h-[3rem]">
        <div className="flex-1 min-w-0 flex items-center gap-2">
          {loadingAlbums ? (
            <div className="flex gap-2 px-1">
              <div className="h-8 w-24 rounded-lg bg-muted/40 animate-pulse" />
              <div className="h-8 w-20 rounded-lg bg-muted/40 animate-pulse" />
            </div>
          ) : albums.length === 0 ? (
            <button
              type="button"
              onClick={onCreateAlbum}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-lg border border-dashed border-border/60 text-xs text-muted-foreground hover:text-indigo-500 hover:border-indigo-500/30 transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              {t('memories.createFirstAlbum')}
            </button>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin min-w-0 flex-1 py-0.5">
              {albums.map((album) => (
                <div key={album.id} className="relative shrink-0 group">
                  <button
                    type="button"
                    onClick={() => handleSelectAlbum(album)}
                    className={albumChipClass(selectedAlbumId === album.id)}
                    title={album.name}
                  >
                    <Folder className={cn('h-3.5 w-3.5 shrink-0', selectedAlbumId === album.id ? 'text-white/90' : 'text-indigo-500/80')} />
                    <span className="truncate">{album.name}</span>
                    <span className={cn('text-[10px] tabular-nums shrink-0', selectedAlbumId === album.id ? 'text-white/75' : 'opacity-50')}>
                      {album.item_count ?? 0}
                    </span>
                    {album.visibility === 'password' && <Lock className="h-2.5 w-2.5 shrink-0 opacity-70" />}
                    {album.visibility === 'members' && <Users className="h-2.5 w-2.5 shrink-0 opacity-70" />}
                  </button>
                  {canManageAlbum(album) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className="absolute -top-1 -right-1 h-5 w-5 rounded-md bg-background border border-border/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm z-10"
                        aria-label={t('memories.albumActions')}
                      >
                        <MoreHorizontal className="h-3 w-3" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-36">
                        <DropdownMenuItem onClick={() => onEditAlbum(album)}>
                          <Pencil className="h-3.5 w-3.5 mr-2" />
                          {t('memories.editAlbum')}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDeleteAlbum(album)}>
                          <Trash2 className="h-3.5 w-3.5 mr-2" />
                          {t('common.delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 gap-1.5 rounded-lg border-border/60 bg-background/60 text-xs px-2.5 sm:px-3"
          onClick={onCreateAlbum}
        >
          <FolderPlus className="h-3.5 w-3.5 text-indigo-500" />
          <span className="hidden sm:inline">{t('memories.createAlbum')}</span>
        </Button>
      </div>
    </div>
  )
}

/** @deprecated Use MemoryLibraryRail */
export const MemoryAlbumRail = MemoryLibraryRail
