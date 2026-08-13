'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, FileText, FileUp, ImagePlus, Loader2, Mic, Paperclip, Square, X } from 'lucide-react'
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
  audioFiles: File[]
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
type AudioDraft = { id: string; file: File; preview: string; durationSec?: number }

function hasMediaProof(
  photos: number,
  files: number,
  audio: number,
  textProof: string
) {
  return photos > 0 || files > 0 || audio > 0 || textProof.trim().length > 0
}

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
  const [audioClips, setAudioClips] = useState<AudioDraft[]>([])
  const [compressing, setCompressing] = useState(false)
  const [recording, setRecording] = useState(false)
  const photoRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const recordStartedRef = useRef<number>(0)

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.preview))
      audioClips.forEach((a) => URL.revokeObjectURL(a.preview))
    }
  }, [photos, audioClips])

  const proofType = task?.proof_type ?? 'none'

  const canSubmit = useMemo(() => {
    if (!task) return false
    if (proofType === 'none') return true
    if (proofType === 'photo') return photos.length > 0
    if (proofType === 'file') return files.length > 0
    if (proofType === 'audio') return audioClips.length > 0
    if (proofType === 'text') return textProof.trim().length > 0
    if (proofType === 'media') {
      return hasMediaProof(photos.length, files.length, audioClips.length, textProof)
    }
    return false
  }, [task, proofType, photos.length, files.length, audioClips.length, textProof])

  if (!task) return null

  const reset = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.preview))
    audioClips.forEach((a) => URL.revokeObjectURL(a.preview))
    setPhotos([])
    setFiles([])
    setAudioClips([])
    setNote('')
    setTextProof('')
    setRecording(false)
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

  const removeAudio = (id: string) => {
    setAudioClips((prev) => {
      const target = prev.find((a) => a.id === id)
      if (target) URL.revokeObjectURL(target.preview)
      return prev.filter((a) => a.id !== id)
    })
  }

  const startRecording = async () => {
    if (recording || audioClips.length >= 2) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []
      recordStartedRef.current = Date.now()

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        const mime = mediaRecorder.mimeType || 'audio/webm'
        const blob = new Blob(audioChunksRef.current, { type: mime })
        if (blob.size === 0) return
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'
        const file = new File([blob], `voice-proof-${Date.now()}.${ext}`, { type: mime })
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartedRef.current) / 1000))
        setAudioClips((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            file,
            preview: URL.createObjectURL(blob),
            durationSec,
          },
        ].slice(0, 2))
      }

      mediaRecorder.start()
      setRecording(true)
    } catch {
      // Mic permission denied or unavailable
    }
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    setRecording(false)
  }

  const handleSubmit = () => {
    if (!canSubmit) return
    onSubmit({
      note: note.trim(),
      textProof: textProof.trim(),
      photos: photos.map((p) => p.file),
      files: files.map((f) => f.file),
      audioFiles: audioClips.map((a) => a.file),
    })
  }

  const busy = submitting || compressing
  const showPhotos = proofType === 'photo' || proofType === 'media'
  const showFiles = proofType === 'file' || proofType === 'media'
  const showAudio = proofType === 'audio' || proofType === 'media'
  const showText = proofType === 'text' || proofType === 'media'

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
              accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp,.heic,.zip,.mp3,.wav,.m4a,.webm"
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

        {showAudio && (
          <div className="space-y-3 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5" /> {t('tasks.proofVoice')}
            </Label>
            <div className="flex gap-2">
              {!recording ? (
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 gap-2"
                  disabled={busy || audioClips.length >= 2}
                  onClick={() => void startRecording()}
                >
                  <Mic className="h-4 w-4" /> {t('tasks.recordVoice')}
                </Button>
              ) : (
                <Button type="button" variant="destructive" className="flex-1 gap-2" onClick={stopRecording}>
                  <Square className="h-4 w-4 fill-current" /> {t('tasks.stopRecording')}
                </Button>
              )}
            </div>
            {recording && (
              <p className="text-[10px] text-rose-500 text-center animate-pulse">{t('tasks.recording')}</p>
            )}
            {audioClips.length > 0 && (
              <ul className="space-y-2">
                {audioClips.map((a) => (
                  <li key={a.id} className="rounded-lg border border-border/60 bg-secondary/30 p-2 space-y-1">
                    <audio controls src={a.preview} className="w-full h-9" />
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>{a.durationSec ? t('tasks.voiceDuration', { n: a.durationSec }) : a.file.name}</span>
                      <button type="button" onClick={() => removeAudio(a.id)} className="hover:text-foreground">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {showText && (
          <div className="space-y-1.5 pt-1">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> {proofType === 'media' ? t('tasks.proofAnswerOptional') : t('tasks.proofAnswer')}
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
