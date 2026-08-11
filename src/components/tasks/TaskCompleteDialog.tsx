'use client'

import { useState } from 'react'
import { Camera, FileText } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import type { Task } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'

export type TaskCompletionPayload = {
  photoProofUrl?: string | null
  completionNote?: string | null
  file?: File | null
}

interface TaskCompleteDialogProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: TaskCompletionPayload) => void
  submitting?: boolean
}

export function TaskCompleteDialog({
  task,
  open,
  onOpenChange,
  onSubmit,
  submitting,
}: TaskCompleteDialogProps) {
  const { t } = useTranslation()
  const [photoUrl, setPhotoUrl] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)

  if (!task) return null

  const proofType = task.proof_type ?? 'photo'

  const handleSubmit = () => {
    if (proofType === 'photo' && !file && !photoUrl.trim()) return
    if (proofType === 'text' && !note.trim()) return
    onSubmit({
      photoProofUrl: proofType === 'photo' ? photoUrl.trim() || null : null,
      completionNote: note.trim() || null,
      file: proofType === 'photo' ? file : null,
    })
  }

  const canSubmit =
    proofType === 'none' ||
    (proofType === 'photo' && (!!file || !!photoUrl.trim())) ||
    (proofType === 'text' && !!note.trim())

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setPhotoUrl('')
          setNote('')
          setFile(null)
        }
        onOpenChange(o)
      }}
    >
      <DialogContent className="rounded-xl max-w-md">
        <DialogHeader>
          <DialogTitle>{t('tasks.completeTitle')}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          {t('tasks.completeDesc', { title: task.title })}
        </p>

        {proofType === 'photo' && (
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5" /> {t('tasks.proofPhoto')}
              </Label>
              <Input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  setFile(f)
                  if (f) setPhotoUrl('')
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.proofPhotoUrl')}</Label>
              <Input
                placeholder="https://..."
                value={photoUrl}
                disabled={!!file}
                onChange={(e) => setPhotoUrl(e.target.value)}
              />
            </div>
          </div>
        )}

        {proofType === 'text' && (
          <div className="space-y-1.5 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> {t('tasks.proofAnswer')}
            </Label>
            <Textarea
              placeholder={t('tasks.proofAnswerPlaceholder')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[100px]"
            />
          </div>
        )}

        {proofType === 'none' && (
          <p className="text-sm text-muted-foreground pt-1">{t('tasks.proofNone')}</p>
        )}

        {(proofType === 'photo' || proofType === 'none') && (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">{t('tasks.proofNoteOptional')}</Label>
            <Textarea
              placeholder={t('tasks.proofNotePlaceholder')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[72px]"
            />
          </div>
        )}

        <Button
          className="w-full teal-btn-primary h-10 rounded-lg"
          disabled={submitting || !canSubmit}
          onClick={handleSubmit}
        >
          {submitting ? t('common.saving') : t('tasks.submitForApproval')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
