'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { toast } from 'sonner'
import type { MemoryAlbumType, MemoryAlbumVisibility } from '@/types/database'

interface MemoryCreateAlbumDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}

export function MemoryCreateAlbumDialog({ open, onOpenChange, onCreated }: MemoryCreateAlbumDialogProps) {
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

  const handleCreate = async () => {
    if (!name.trim()) return
    setSaving(true)
    try {
      const res = await fetch('/api/memories/albums', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          albumType,
          visibility,
          password: visibility === 'password' ? password : undefined,
          year: albumType === 'year' ? year : undefined,
          memberIds: visibility === 'members' ? selectedMembers : undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      toast.success(t('memories.albumCreated'))
      onCreated()
      onOpenChange(false)
      setName('')
      setDescription('')
      setPassword('')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.albumCreateFailed'))
    } finally {
      setSaving(false)
    }
  }

  const types: { id: MemoryAlbumType; label: string }[] = [
    { id: 'event', label: t('memories.albumTypeEvent') },
    { id: 'year', label: t('memories.albumTypeYear') },
    { id: 'person', label: t('memories.albumTypePerson') },
    { id: 'milestone', label: t('memories.albumTypeMilestone') },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('memories.createAlbum')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.albumName')}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('memories.albumNamePlaceholder')} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.albumDescription')}</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px]" />
          </div>
          <div className="flex flex-wrap gap-2">
            {types.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setAlbumType(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  albumType === id
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                    : 'border-border/60 text-muted-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {albumType === 'year' && (
            <Input type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2024" />
          )}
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
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('memories.albumPassword')} />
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
        <Button className="w-full teal-btn-primary gap-2" disabled={saving || !name.trim()} onClick={() => void handleCreate()}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t('memories.createAlbum')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
