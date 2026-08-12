'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, FileText, ImagePlus, Loader2, X } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import type { Task } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import { compressImageFile } from '@/lib/tasks/imageCompress'

export type TaskCompletionPayload = {
  note: string
  textProof: string
  photos: File[]
}

interface TaskCompleteDialogProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: TaskCompletionPayload) => void
  submitting?: boolean
  uploadProgress?: number
}

type PhotoDraft = { id: string; file: File; preview: string }

export function TaskCompleteDialog({
  task,
  open,
  onOpenChange,
  onSubmit,
  submitting,
  uploadProgress,
}: TaskCompleteDialogProps) {
  const { t } = useTranslation()
  const [note, setNote] = useState('')
  const [textProof, setTextProof] = useState('')
  const [photos, setPhotos] = useState<PhotoDraft[]>([])
  const [compressing, setCompressing] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.preview))
    }
  }, [photos])

  const proofType = task?.proof_type ?? 'photo'

  const canSubmit = useMemo(() => {
    if (!task) return false
    if (proofType === 'none') return true
    if (proofType === 'photo') return photos.length > 0
    if (proofType === 'text') return textProof.trim().length > 0
    return false
  }, [task, proofType, photos.length, textProof])

  if (!task) return null

  const reset = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.preview))
    setPhotos([])
    setNote('')
    setTextProof('')
  }

  const addPhotos = async (fileList: FileList | null) => {
    if (!fileList?.length) return
    setCompressing(true)
    try {
      const next: PhotoDraft[] = []
      for (const raw of Array.from(fileList)) {
        const file = await compressImageFile(raw)
        next.push({
          id: crypto.randomUUID(),
          file,
          preview: URL.createObjectURL(file),
        })
      }
      setPhotos((prev) => [...prev, ...next].slice(0, 6))
    } finally {
      setCompressing(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) URL.revokeObjectURL(target.preview)
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleSubmit = () => {
    if (!canSubmit) return
    onSubmit({
      note: note.trim(),
      textProof: textProof.trim(),
      photos: photos.map((p) => p.file),
    })
  }

  const busy = submitting || compressing

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset()
        onOpenChange(o)
      }}
    >
      <DialogContent className="rounded-xl max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('tasks.completeTitle')}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          {t('tasks.completeDesc', { title: task.title })}
        </p>

        {proofType === 'photo' && (
          <div className="space-y-3 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> {t('tasks.proofPhotos')}
            </Label>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              className="hidden"
              onChange={(e) => void addPhotos(e.target.files)}
            />

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy || photos.length >= 6}
              className="w-full rounded-xl border-2 border-dashed border-border/80 bg-secondary/30 hover:bg-secondary/50 hover:border-indigo-500/40 transition-colors p-6 flex flex-col items-center gap-2 disabled:opacity-50"
            >
              {compressing ? (
                <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
              ) : (
                <ImagePlus className="h-8 w-8 text-indigo-500" />
              )}
              <span className="text-sm font-medium">{t('tasks.addPhotos')}</span>
              <span className="text-[10px] text-muted-foreground">{t('tasks.addPhotosHint')}</span>
            </button>

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p) => (
                  <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-border/60 bg-secondary/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.preview} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/60 text-white flex items-center justify-center"
                      aria-label="Remove photo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {proofType === 'text' && (
          <div className="space-y-1.5 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> {t('tasks.proofAnswer')}
            </Label>
            <Textarea
              placeholder={t('tasks.proofAnswerPlaceholder')}
              value={textProof}
              onChange={(e) => setTextProof(e.target.value)}
              className="min-h-[100px]"
            />
          </div>
        )}

        {proofType === 'none' && (
          <p className="text-sm text-muted-foreground pt-1">{t('tasks.proofNone')}</p>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">{t('tasks.proofNoteOptional')}</Label>
          <Textarea
            placeholder={t('tasks.proofNotePlaceholder')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-[72px]"
          />
        </div>

        {typeof uploadProgress === 'number' && uploadProgress > 0 && uploadProgress < 100 && (
          <div className="space-y-1">
            <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
              <div className="h-full bg-indigo-500 transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
            <p className="text-[10px] text-muted-foreground text-center">{t('tasks.uploadingProof', { n: uploadProgress })}</p>
          </div>
        )}

        <Button
          className="w-full teal-btn-primary h-10 rounded-lg gap-2"
          disabled={busy || !canSubmit}
          onClick={handleSubmit}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {submitting ? t('common.saving') : t('tasks.submitForApproval')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
