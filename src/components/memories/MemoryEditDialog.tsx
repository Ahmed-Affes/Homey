'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import type { Profile } from '@/types/database'
import { toast } from 'sonner'
import { LocationPicker } from '@/components/location/LocationPicker'
import type { LocationPickerValue } from '@/components/location/LocationPicker'
import { cn } from '@/lib/utils'

interface MemoryEditDialogProps {
  memory: MemoryWithUrl | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  onSaved: (memory: MemoryWithUrl) => void
}

export function MemoryEditDialog({ memory, open, onOpenChange, members, onSaved }: MemoryEditDialogProps) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [caption, setCaption] = useState('')
  const [story, setStory] = useState('')
  const [searchTags, setSearchTags] = useState('')
  const [memoryDate, setMemoryDate] = useState('')
  const [location, setLocation] = useState<LocationPickerValue>({ label: '' })
  const [taggedIds, setTaggedIds] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!memory || !open) return
    setTitle(memory.title || '')
    setCaption(memory.caption || '')
    setStory(memory.story || '')
    setSearchTags((memory.search_tags ?? []).join(', '))
    setMemoryDate(memory.memory_date.slice(0, 10))
    setLocation({
      label: memory.location_name || '',
      lat: memory.latitude,
      lng: memory.longitude,
    })
    setTaggedIds(memory.tagged_people?.map((p) => p.user_id) ?? [])
  }, [memory, open])

  const handleSave = async () => {
    if (!memory) return
    setSaving(true)
    try {
      const [memRes, tagRes] = await Promise.all([
        fetch(`/api/memories/${memory.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            caption,
            story,
            memoryDate,
            searchTags,
            locationName: location.label,
            latitude: location.lat ?? null,
            longitude: location.lng ?? null,
          }),
        }),
        fetch(`/api/memories/${memory.id}/tags`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds: taggedIds }),
        }),
      ])
      const json = await memRes.json()
      if (!memRes.ok) throw new Error(json.error || t('memories.editFailed'))
      if (!tagRes.ok) {
        const tagJson = await tagRes.json()
        throw new Error(tagJson.error || t('memories.editFailed'))
      }
      toast.success(t('memories.editSaved'))
      onSaved({
        ...json.memory,
        tagged_people: taggedIds.map((id) => ({
          user_id: id,
          user_name: members.find((m) => m.user_id === id)?.full_name ?? null,
        })),
      })
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.editFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('memories.editTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.titleOptional')}</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('memories.titlePlaceholder')} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.memoryDate')}</Label>
            <Input type="date" value={memoryDate} onChange={(e) => setMemoryDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.locationPlaceholder')}</Label>
            <LocationPicker
              value={location}
              onChange={setLocation}
              placeholder={t('memories.locationPlaceholder')}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.captionOptional')}</Label>
            <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('memories.captionPlaceholder')} className="min-h-[72px]" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.storyOptional')}</Label>
            <Textarea value={story} onChange={(e) => setStory(e.target.value)} placeholder={t('memories.storyPlaceholder')} className="min-h-[88px]" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.tagsLabel')}</Label>
            <Input value={searchTags} onChange={(e) => setSearchTags(e.target.value)} placeholder={t('memories.tagsPlaceholder')} />
          </div>
          {members.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs">{t('memories.tagPeople')}</Label>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <button
                    key={m.user_id}
                    type="button"
                    onClick={() =>
                      setTaggedIds((prev) =>
                        prev.includes(m.user_id) ? prev.filter((id) => id !== m.user_id) : [...prev, m.user_id]
                      )
                    }
                    className={cn(
                      'px-2.5 py-1 rounded-full text-xs border transition-colors',
                      taggedIds.includes(m.user_id)
                        ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                        : 'border-border/60 text-muted-foreground'
                    )}
                  >
                    {m.full_name || m.user_id.slice(0, 6)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <Button className="w-full teal-btn-primary gap-2" disabled={saving} onClick={() => void handleSave()}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? t('common.saving') : t('common.save')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
