'use client'

import { useEffect, useState } from 'react'
import { FolderPlus, Lock, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { MemoryAlbum } from '@/types/database'

interface MemoryAlbumSidebarProps {
  selectedId: string | null
  onSelect: (id: string | null) => void
  onCreate: () => void
  className?: string
}

export function MemoryAlbumSidebar({ selectedId, onSelect, onCreate, className }: MemoryAlbumSidebarProps) {
  const { t } = useTranslation()
  const [albums, setAlbums] = useState<MemoryAlbum[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void fetch('/api/memories/albums')
      .then((r) => r.json())
      .then((json) => setAlbums(json.albums ?? []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className={cn('studio-panel p-3 space-y-2', className)}>
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          {t('memories.albums')}
        </h3>
        <button
          type="button"
          onClick={onCreate}
          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-indigo-500/10 text-indigo-500 transition-colors"
          title={t('memories.createAlbum')}
        >
          <FolderPlus className="h-4 w-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={cn(
          'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors',
          selectedId === null
            ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-medium'
            : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
        )}
      >
        {t('memories.allPhotos')}
      </button>
      {loading ? (
        <div className="space-y-2 px-1">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-9 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : albums.length === 0 ? (
        <p className="text-xs text-muted-foreground px-2 py-1">{t('memories.noAlbumsYet')}</p>
      ) : (
        <div className="space-y-0.5 max-h-[280px] overflow-y-auto">
          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onSelect(album.id)}
              className={cn(
                'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2',
                selectedId === album.id
                  ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-medium'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
              )}
            >
              <span className="truncate flex-1">{album.name}</span>
              {album.visibility === 'password' && <Lock className="h-3 w-3 shrink-0 opacity-60" />}
              {album.visibility === 'members' && <Users className="h-3 w-3 shrink-0 opacity-60" />}
              <span className="text-[10px] tabular-nums opacity-70">{album.item_count ?? 0}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function refreshAlbumSidebar() {
  window.dispatchEvent(new CustomEvent('memory-albums-refresh'))
}
