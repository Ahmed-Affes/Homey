'use client'

import { FolderPlus, Lock, MoreHorizontal, Pencil, Trash2, Users } from 'lucide-react'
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

function albumFromPayload(row: Record<string, unknown>): AlbumListItem {
  const { password_hash: _, ...rest } = row
  return {
    ...(rest as unknown as MemoryAlbum),
    requires_password: row.visibility === 'password',
  }
}

interface MemoryAlbumRailProps {
  selectedId: string | null
  refreshKey?: number
  onSelect: (id: string | null) => void
  onCreate: () => void
  onEdit: (album: AlbumListItem) => void
  onDelete: (album: AlbumListItem) => void
  onRequestUnlock: (album: AlbumListItem) => void
  className?: string
}

export function MemoryAlbumRail({
  selectedId,
  refreshKey = 0,
  onSelect,
  onCreate,
  onEdit,
  onDelete,
  onRequestUnlock,
  className,
}: MemoryAlbumRailProps) {
  const { t } = useTranslation()
  const { userProfile, currentHousehold } = useHouseholdStore()
  const [albums, setAlbums] = useState<AlbumListItem[]>([])
  const [loading, setLoading] = useState(true)
  const selectedIdRef = useRef(selectedId)
  selectedIdRef.current = selectedId

  const loadAlbums = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch('/api/memories/albums')
      const json = await res.json()
      setAlbums(json.albums ?? [])
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAlbums()
  }, [loadAlbums, refreshKey])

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
        if (selectedIdRef.current === id) onSelect(null)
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
    onSelect(album.id)
  }

  const pillClass = (active: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 shrink-0 h-8 px-3 rounded-full text-xs font-medium border transition-all',
      active
        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm shadow-indigo-500/25'
        : 'bg-background/80 text-muted-foreground border-border/60 hover:text-foreground hover:border-indigo-500/30'
    )

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t('memories.albums')}
        </span>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-500 hover:text-indigo-400 transition-colors"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          {t('memories.createAlbum')}
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin -mx-1 px-1">
        <button type="button" onClick={() => onSelect(null)} className={pillClass(selectedId === null)}>
          {t('memories.allPhotos')}
        </button>

        {loading ? (
          <>
            <div className="h-8 w-20 rounded-full bg-muted/50 animate-pulse shrink-0" />
            <div className="h-8 w-16 rounded-full bg-muted/50 animate-pulse shrink-0" />
          </>
        ) : (
          albums.map((album) => (
            <div key={album.id} className="relative shrink-0 group">
              <button type="button" onClick={() => handleSelectAlbum(album)} className={pillClass(selectedId === album.id)}>
                {album.visibility === 'password' && <Lock className="h-3 w-3 opacity-80" />}
                {album.visibility === 'members' && <Users className="h-3 w-3 opacity-80" />}
                <span className="max-w-[8rem] truncate">{album.name}</span>
                <span className={cn('text-[10px] tabular-nums', selectedId === album.id ? 'text-white/80' : 'opacity-50')}>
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
                    <DropdownMenuItem onClick={() => onEdit(album)}>
                      <Pencil className="h-3.5 w-3.5 mr-2" />
                      {t('memories.editAlbum')}
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDelete(album)}>
                      <Trash2 className="h-3.5 w-3.5 mr-2" />
                      {t('common.delete')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          ))
        )}

        {!loading && albums.length === 0 && (
          <span className="text-[11px] text-muted-foreground shrink-0 py-1">{t('memories.noAlbumsYet')}</span>
        )}
      </div>
    </div>
  )
}
