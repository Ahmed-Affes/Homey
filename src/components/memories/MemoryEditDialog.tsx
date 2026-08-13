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
import { toast } from 'sonner'

interface MemoryEditDialogProps {
  memory: MemoryWithUrl | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (memory: MemoryWithUrl) => void
}

export function MemoryEditDialog({ memory, open, onOpenChange, onSaved }: MemoryEditDialogProps) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [caption, setCaption] = useState('')
  const [memoryDate, setMemoryDate] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!memory || !open) return
    setTitle(memory.title || '')
    setCaption(memory.caption || '')
    setMemoryDate(memory.memory_date.slice(0, 10))
  }, [memory, open])

  const handleSave = async () => {
    if (!memory) return
    setSaving(true)
    try {
      const res = await fetch(`/api/memories/${memory.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, caption, memoryDate }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.editFailed'))
      toast.success(t('memories.editSaved'))
      onSaved(json.memory)
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.editFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md">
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
            <Label className="text-xs">{t('memories.captionOptional')}</Label>
            <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('memories.captionPlaceholder')} className="min-h-[88px]" />
          </div>
        </div>
        <Button className="w-full teal-btn-primary gap-2" disabled={saving} onClick={() => void handleSave()}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? t('common.saving') : t('common.save')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
