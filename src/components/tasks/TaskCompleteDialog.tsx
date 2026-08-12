'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, FileText, FileUp, ImagePlus, Loader2, Paperclip, X } from 'lucide-react'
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
  files: File[]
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
type FileDraft = { id: string; file: File }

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
  const [files, setFiles] = useState<FileDraft[]>([])
  const [compressing, setCompressing] = useState(false)
  const photoRef = useRef<HTMLInputElement>(null)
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
    if (proofType === 'file') return files.length > 0
    if (proofType === 'media') return photos.length > 0 || files.length > 0
    if (proofType === 'text') return textProof.trim().length > 0
    return false
  }, [task, proofType, photos.length, files.length, textProof])

  if (!task) return null

  const reset = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.preview))
    setPhotos([])
    setFiles([])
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
      if (photoRef.current) photoRef.current.value = ''
    }
  }

  const addFiles = (fileList: FileList | null) => {
    if (!fileList?.length) return
    const next = Array.from(fileList).map((file) => ({ id: crypto.randomUUID(), file }))
    setFiles((prev) => [...prev, ...next].slice(0, 4))
    if (fileRef.current) fileRef.current.value = ''
  }

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) URL.revokeObjectURL(target.preview)
      return prev.filter((p) => p.id !== id)
    })
  }

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }

  const handleSubmit = () => {
    if (!canSubmit) return
    onSubmit({
      note: note.trim(),
      textProof: textProof.trim(),
      photos: photos.map((p) => p.file),
      files: files.map((f) => f.file),
    })
  }

  const busy = submitting || compressing
  const showPhotos = proofType === 'photo' || proofType === 'media'
  const showFiles = proofType === 'file' || proofType === 'media'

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

        {showPhotos && (
          <div className="space-y-3 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> {t('tasks.proofPhotos')}
            </Label>
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              className="hidden"
              onChange={(e) => void addPhotos(e.target.files)}
            />
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              disabled={busy || photos.length >= 6}
              className="w-full rounded-xl border-2 border-dashed border-border/80 bg-secondary/30 hover:bg-secondary/50 hover:border-indigo-500/40 transition-colors p-5 flex flex-col items-center gap-2 disabled:opacity-50"
            >
              {compressing ? <Loader2 className="h-7 w-7 text-indigo-500 animate-spin" /> : <ImagePlus className="h-7 w-7 text-indigo-500" />}
              <span className="text-sm font-medium">{t('tasks.addPhotos')}</span>
            </button>
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p) => (
                  <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-border/60 bg-secondary/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.preview} alt="" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => removePhoto(p.id)} className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/60 text-white flex items-center justify-center" aria-label="Remove photo">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {showFiles && (
          <div className="space-y-3 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" /> {t('tasks.proofFiles')}
            </Label>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp,.heic,.zip"
              className="hidden"
              onChange={(e) => addFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy || files.length >= 4}
              className="w-full rounded-xl border-2 border-dashed border-border/80 bg-secondary/30 hover:bg-secondary/50 hover:border-indigo-500/40 transition-colors p-5 flex flex-col items-center gap-2 disabled:opacity-50"
            >
              <FileUp className="h-7 w-7 text-indigo-500" />
              <span className="text-sm font-medium">{t('tasks.addFiles')}</span>
              <span className="text-[10px] text-muted-foreground">{t('tasks.addFilesHint')}</span>
            </button>
            {files.length > 0 && (
              <ul className="space-y-1.5">
                {files.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-secondary/30 px-3 py-2 text-xs">
                    <span className="truncate">{f.file.name}</span>
                    <button type="button" onClick={() => removeFile(f.id)} className="text-muted-foreground hover:text-foreground shrink-0">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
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

        <Button className="w-full teal-btn-primary h-10 rounded-lg gap-2" disabled={busy || !canSubmit} onClick={handleSubmit}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {submitting ? t('common.saving') : t('tasks.submitForApproval')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
