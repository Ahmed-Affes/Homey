'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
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

type AlbumListItem = MemoryAlbum & { requires_password?: boolean; item_count?: number }

function albumFromPayload(row: Record<string, unknown>): AlbumListItem {
  const { password_hash: _, ...rest } = row
  return {
    ...(rest as unknown as MemoryAlbum),
    requires_password: row.visibility === 'password',
  }
}

interface MemoryAlbumSidebarProps {
  selectedId: string | null
  refreshKey?: number
  onSelect: (id: string | null) => void
  onCreate: () => void
  onEdit: (album: AlbumListItem) => void
  onDelete: (album: AlbumListItem) => void
  onRequestUnlock: (album: AlbumListItem) => void
  className?: string
}

export function MemoryAlbumSidebar({
  selectedId,
  refreshKey = 0,
  onSelect,
  onCreate,
  onEdit,
  onDelete,
  onRequestUnlock,
  className,
}: MemoryAlbumSidebarProps) {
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

  return (
    <nav
      className={cn(
        'studio-panel p-3 space-y-2 h-fit w-full xl:sticky xl:top-4 xl:self-start shrink-0 border-indigo-500/10',
        className
      )}
      aria-label={t('memories.albums')}
    >
      <div className="flex items-center justify-between px-1 pb-0.5">
        <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
          {t('memories.albums')}
        </h3>
        <button
          type="button"
          onClick={onCreate}
          className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-indigo-500/10 text-indigo-500 transition-colors"
          title={t('memories.createAlbum')}
        >
          <FolderPlus className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(null)}
        className={cn(
          'w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors',
          selectedId === null
            ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-medium'
            : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
        )}
      >
        {t('memories.allPhotos')}
      </button>

      {loading ? (
        <div className="space-y-1 px-0.5">
          {[1, 2].map((i) => (
            <div key={i} className="h-7 rounded-md bg-muted/60 animate-pulse" />
          ))}
        </div>
      ) : albums.length === 0 ? (
        <p className="text-[11px] text-muted-foreground px-2 py-1 leading-snug">{t('memories.noAlbumsYet')}</p>
      ) : (
        <ul className="space-y-0.5 max-h-[min(40vh,240px)] overflow-y-auto pr-0.5">
          {albums.map((album) => (
            <li key={album.id} className="flex items-center gap-0.5 group">
              <button
                type="button"
                onClick={() => handleSelectAlbum(album)}
                className={cn(
                  'flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-1.5',
                  selectedId === album.id
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-medium'
                    : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                )}
              >
                <span className="truncate flex-1">{album.name}</span>
                {album.visibility === 'password' && <Lock className="h-2.5 w-2.5 shrink-0 opacity-50" />}
                {album.visibility === 'members' && <Users className="h-2.5 w-2.5 shrink-0 opacity-50" />}
                <span className="text-[9px] tabular-nums opacity-60 shrink-0">{album.item_count ?? 0}</span>
              </button>
              {canManageAlbum(album) && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    className="h-7 w-7 shrink-0 rounded-md flex items-center justify-center opacity-60 group-hover:opacity-100 hover:bg-secondary/80 text-muted-foreground transition-opacity"
                    aria-label={t('memories.albumActions')}
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem onClick={() => onEdit(album)}>
                      <Pencil className="h-3.5 w-3.5 mr-2" />
                      {t('memories.editAlbum')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => onDelete(album)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-2" />
                      {t('common.delete')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
