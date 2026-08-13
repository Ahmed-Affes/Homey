'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { toast } from 'sonner'
import type { MemoryAlbum, MemoryAlbumType, MemoryAlbumVisibility } from '@/types/database'

interface MemoryEditAlbumDialogProps {
  album: MemoryAlbum | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
  onDeleted: () => void
}

export function MemoryEditAlbumDialog({ album, open, onOpenChange, onSaved, onDeleted }: MemoryEditAlbumDialogProps) {
  const { t } = useTranslation()
  const { members } = useHouseholdStore()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [albumType, setAlbumType] = useState<MemoryAlbumType>('event')
  const [visibility, setVisibility] = useState<MemoryAlbumVisibility>('household')
  const [password, setPassword] = useState('')
  const [year, setYear] = useState('')
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!album || !open) return
    setName(album.name)
    setDescription(album.description || '')
    setAlbumType(album.album_type)
    setVisibility(album.visibility)
    setYear(album.year ? String(album.year) : '')
    setPassword('')
    setSelectedMembers([])
  }, [album, open])

  const handleSave = async () => {
    if (!album || !name.trim()) return
    setSaving(true)
    try {
      const res = await fetch(`/api/memories/albums/${album.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          visibility,
          password: visibility === 'password' && password ? password : undefined,
          albumType,
          year: albumType === 'year' ? year : undefined,
          memberIds: visibility === 'members' ? selectedMembers : undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      toast.success(t('memories.albumUpdated'))
      onSaved()
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.albumUpdateFailed'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!album) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/memories/albums/${album.id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      toast.success(t('memories.albumDeleted'))
      onDeleted()
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.albumDeleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  if (!album) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('memories.editAlbum')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.albumName')}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.albumDescription')}</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px]" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.albumPrivacy')}</Label>
            <div className="flex flex-wrap gap-2">
              {(['household', 'members', 'password'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisibility(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    visibility === v
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                      : 'border-border/60 text-muted-foreground'
                  }`}
                >
                  {t(
                    v === 'household'
                      ? 'memories.visibilityHousehold'
                      : v === 'members'
                        ? 'memories.visibilityMembers'
                        : 'memories.visibilityPassword'
                  )}
                </button>
              ))}
            </div>
          </div>
          {visibility === 'password' && (
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('memories.albumPasswordNew')}
            />
          )}
          {visibility === 'members' && (
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <button
                  key={m.user_id}
                  type="button"
                  onClick={() =>
                    setSelectedMembers((prev) =>
                      prev.includes(m.user_id) ? prev.filter((id) => id !== m.user_id) : [...prev, m.user_id]
                    )
                  }
                  className={`px-2.5 py-1 rounded-full text-xs border ${
                    selectedMembers.includes(m.user_id)
                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                      : 'border-border/60 text-muted-foreground'
                  }`}
                >
                  {m.full_name || m.user_id.slice(0, 6)}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="destructive" className="gap-2" disabled={deleting} onClick={() => void handleDelete()}>
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('common.delete')}
          </Button>
          <Button className="flex-1 teal-btn-primary gap-2" disabled={saving || !name.trim()} onClick={() => void handleSave()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('common.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
