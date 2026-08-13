'use client'

import { FolderPlus, Lock, MoreHorizontal, Pencil, Star, Trash2, Users } from 'lucide-react'
import { isParent } from '@/lib/roles'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

  const isAll = view.type === 'all'
  const isFavorites = view.type === 'favorites'
  const selectedAlbumId = view.type === 'album' ? view.id : null

  const pillClass = (active: boolean, accent?: 'amber' | 'indigo') =>
    cn(
      'inline-flex items-center gap-1.5 shrink-0 h-8 px-3 rounded-full text-xs font-medium border transition-all',
      active && accent === 'amber'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
        : active
          ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm shadow-indigo-500/25'
          : 'bg-background/80 text-muted-foreground border-border/60 hover:text-foreground hover:border-indigo-500/30'
    )

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t('memories.library')}
        </span>
        <button
          type="button"
          onClick={onCreateAlbum}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-500 hover:text-indigo-400 transition-colors"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          {t('memories.createAlbum')}
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-thin -mx-1 px-1">
          <button type="button" onClick={() => onViewChange({ type: 'all' })} className={pillClass(isAll)}>
            {t('memories.allPhotos')}
          </button>

          {favoriteShelves.map((shelf) => (
            <button
              key={shelf.userId}
              type="button"
              onClick={() => onViewChange({ type: 'favorites', userId: shelf.userId })}
              className={pillClass(isFavorites && view.type === 'favorites' && view.userId === shelf.userId, 'amber')}
            >
              <Star className={cn('h-3 w-3', isFavorites && view.type === 'favorites' && view.userId === shelf.userId && 'fill-current')} />
              {shelf.isMe ? t('memories.myPicks') : shelf.name}
              <span className="text-[10px] tabular-nums opacity-70">{shelf.total}</span>
            </button>
          ))}
        </div>

        {(loadingAlbums || albums.length > 0) && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin -mx-1 px-1">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/70 shrink-0 pr-1">
              {t('memories.albums')}
            </span>
            {loadingAlbums ? (
              <>
                <div className="h-8 w-20 rounded-full bg-muted/50 animate-pulse shrink-0" />
                <div className="h-8 w-16 rounded-full bg-muted/50 animate-pulse shrink-0" />
              </>
            ) : (
              albums.map((album) => (
                <div key={album.id} className="relative shrink-0 group">
                  <button
                    type="button"
                    onClick={() => handleSelectAlbum(album)}
                    className={pillClass(selectedAlbumId === album.id)}
                  >
                    {album.visibility === 'password' && <Lock className="h-3 w-3 opacity-80" />}
                    {album.visibility === 'members' && <Users className="h-3 w-3 opacity-80" />}
                    <span className="max-w-[8rem] truncate">{album.name}</span>
                    <span className={cn('text-[10px] tabular-nums', selectedAlbumId === album.id ? 'text-white/80' : 'opacity-50')}>
                      {album.item_count ?? 0}
                    </span>
                  </button>
                  {canManageAlbum(album) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-background border border-border/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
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
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** @deprecated Use MemoryLibraryRail */
export const MemoryAlbumRail = MemoryLibraryRail
