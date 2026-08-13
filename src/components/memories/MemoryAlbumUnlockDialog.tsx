'use client'

import { useState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslation } from '@/components/providers/I18nProvider'
import { toast } from 'sonner'

const STORAGE_PREFIX = 'homey_album_pw_'

export function saveAlbumPassword(albumId: string, password: string) {
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${albumId}`, password)
  } catch {
    // ignore
  }
}

export function getAlbumPassword(albumId: string): string | null {
  try {
    return sessionStorage.getItem(`${STORAGE_PREFIX}${albumId}`)
  } catch {
    return null
  }
}

export function clearAlbumPassword(albumId: string) {
  try {
    sessionStorage.removeItem(`${STORAGE_PREFIX}${albumId}`)
  } catch {
    // ignore
  }
}

interface MemoryAlbumUnlockDialogProps {
  albumId: string | null
  albumName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onUnlocked: (albumId: string) => void
}

export function MemoryAlbumUnlockDialog({
  albumId,
  albumName,
  open,
  onOpenChange,
  onUnlocked,
}: MemoryAlbumUnlockDialogProps) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleUnlock = async () => {
    if (!albumId || !password) return
    setLoading(true)
    try {
      const res = await fetch(`/api/memories/albums/${albumId}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.albumUnlockFailed'))
      saveAlbumPassword(albumId, password)
      toast.success(t('memories.albumUnlocked'))
      onUnlocked(albumId)
      onOpenChange(false)
      setPassword('')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.albumUnlockFailed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-indigo-500" />
            {t('memories.unlockAlbum')}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t('memories.unlockAlbumDesc', { name: albumName || t('memories.albums') })}
        </p>
        <div className="space-y-1.5">
          <Label className="text-xs">{t('memories.albumPassword')}</Label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void handleUnlock()}
            autoFocus
          />
        </div>
        <Button className="w-full teal-btn-primary gap-2" disabled={loading || !password} onClick={() => void handleUnlock()}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t('memories.unlockAlbum')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
