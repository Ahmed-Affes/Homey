'use client'

import { useEffect, useState } from 'react'
import { FolderPlus, Lock, MoreHorizontal, Pencil, Users } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { getAlbumPassword } from '@/components/memories/MemoryAlbumUnlockDialog'
import type { MemoryAlbum } from '@/types/database'

type AlbumListItem = MemoryAlbum & { requires_password?: boolean }

interface MemoryAlbumSidebarProps {
  selectedId: string | null
  refreshKey?: number
  onSelect: (id: string | null) => void
  onCreate: () => void
  onEdit: (album: AlbumListItem) => void
  onRequestUnlock: (album: AlbumListItem) => void
  className?: string
}

export function MemoryAlbumSidebar({
  selectedId,
  refreshKey = 0,
  onSelect,
  onCreate,
  onEdit,
  onRequestUnlock,
  className,
}: MemoryAlbumSidebarProps) {
  const { t } = useTranslation()
  const { userProfile } = useHouseholdStore()
  const [albums, setAlbums] = useState<AlbumListItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    void fetch('/api/memories/albums')
      .then((r) => r.json())
      .then((json) => setAlbums(json.albums ?? []))
      .finally(() => setLoading(false))
  }, [refreshKey])

  const handleSelectAlbum = (album: AlbumListItem) => {
    const isOwner =
      album.created_by === userProfile?.user_id ||
      userProfile?.role === 'owner' ||
      userProfile?.role === 'admin'

    if (album.visibility === 'password' && !isOwner && !getAlbumPassword(album.id)) {
      onRequestUnlock(album)
      return
    }
    onSelect(album.id)
  }

  return (
    <nav
      className={cn(
        'studio-panel p-2.5 space-y-1.5 h-fit w-full lg:sticky lg:top-4 lg:self-start shrink-0',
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
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="h-7 w-7 shrink-0 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-secondary/80 text-muted-foreground transition-opacity"
                  aria-label={t('memories.albumActions')}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-36">
                  <DropdownMenuItem onClick={() => onEdit(album)}>
                    <Pencil className="h-3.5 w-3.5 mr-2" />
                    {t('memories.editAlbum')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
