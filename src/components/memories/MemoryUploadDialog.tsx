'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, Film, Loader2, Mic, Square, Upload } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useTranslation } from '@/components/providers/I18nProvider'
import { compressImageFile } from '@/lib/tasks/imageCompress'
import type { MemoryMediaType } from '@/types/database'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

interface MemoryUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUploaded: (memory: MemoryWithUrl) => void
}

export function MemoryUploadDialog({ open, onOpenChange, onUploaded }: MemoryUploadDialogProps) {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  const [mediaType, setMediaType] = useState<MemoryMediaType>('photo')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [caption, setCaption] = useState('')
  const [memoryDate, setMemoryDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [submitting, setSubmitting] = useState(false)
  const [recording, setRecording] = useState(false)

  const reset = () => {
    if (preview) URL.revokeObjectURL(preview)
    setFile(null)
    setPreview(null)
    setTitle('')
    setCaption('')
    setMemoryDate(new Date().toISOString().slice(0, 10))
    setMediaType('photo')
    setRecording(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  useEffect(() => {
    if (!open) reset()
  }, [open])

  const pickFile = async (list: FileList | null) => {
    const raw = list?.[0]
    if (!raw) return
    if (preview) URL.revokeObjectURL(preview)
    let next = raw
    if (mediaType === 'photo') next = await compressImageFile(raw, 2400, 0.88)
    setFile(next)
    if (mediaType === 'photo' || mediaType === 'video') {
      setPreview(URL.createObjectURL(next))
    } else {
      setPreview(null)
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const startRecording = async () => {
    if (recording) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      audioChunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop())
        const mime = recorder.mimeType || 'audio/webm'
        const blob = new Blob(audioChunksRef.current, { type: mime })
        const ext = mime.includes('mp4') ? 'm4a' : 'webm'
        setFile(new File([blob], `voice-memory.${ext}`, { type: mime }))
        setMediaType('audio')
        setPreview(null)
      }
      recorder.start()
      setRecording(true)
      setMediaType('audio')
    } catch {
      toast.error(t('memories.micDenied'))
    }
  }

  const stopRecording = () => {
    const rec = mediaRecorderRef.current
    if (rec && rec.state !== 'inactive') rec.stop()
    setRecording(false)
  }

  const handleSubmit = async () => {
    if (!file) {
      toast.error(t('memories.fileRequired'))
      return
    }
    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('mediaType', mediaType)
      form.append('title', title)
      form.append('caption', caption)
      form.append('memoryDate', memoryDate)

      const res = await fetch('/api/memories', { method: 'POST', body: form })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.uploadFailed'))

      toast.success(t('memories.uploaded'))
      onUploaded(json.memory)
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.uploadFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const accept =
    mediaType === 'photo' ? 'image/*' :
    mediaType === 'video' ? 'video/mp4,video/webm,video/quicktime' :
    'audio/*'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('memories.addMemory')}</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 p-1 rounded-xl bg-secondary/50 border border-border/60">
          {(['photo', 'video', 'audio'] as MemoryMediaType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => { setMediaType(type); setFile(null); setPreview(null) }}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors',
                mediaType === type
                  ? 'bg-background shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {type === 'photo' && <Camera className="h-3.5 w-3.5" />}
              {type === 'video' && <Film className="h-3.5 w-3.5" />}
              {type === 'audio' && <Mic className="h-3.5 w-3.5" />}
              {type === 'photo' ? t('memories.typePhoto') : type === 'video' ? t('memories.typeVideo') : t('memories.typeAudio')}
            </button>
          ))}
        </div>

        {mediaType !== 'audio' ? (
          <>
            <input ref={fileRef} type="file" accept={accept} className="hidden" onChange={(e) => void pickFile(e.target.files)} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-border/80 bg-secondary/30 hover:bg-secondary/50 hover:border-indigo-500/40 transition-colors p-6 flex flex-col items-center gap-2"
            >
              <Upload className="h-8 w-8 text-indigo-500" />
              <span className="text-sm font-medium">{t('memories.chooseFile')}</span>
            </button>
            {preview && mediaType === 'photo' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="w-full max-h-48 object-cover rounded-lg border border-border/60" />
            )}
            {preview && mediaType === 'video' && (
              <video src={preview} controls className="w-full max-h-48 rounded-lg bg-black border border-border/60" />
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4 rounded-xl border border-border/60 bg-secondary/20">
            {!recording ? (
              <Button type="button" variant="outline" className="gap-2" onClick={() => void startRecording()}>
                <Mic className="h-4 w-4" /> {t('memories.recordVoice')}
              </Button>
            ) : (
              <Button type="button" variant="destructive" className="gap-2" onClick={stopRecording}>
                <Square className="h-4 w-4 fill-current" /> {t('memories.stopRecording')}
              </Button>
            )}
            {file && <p className="text-xs text-muted-foreground">{file.name}</p>}
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.memoryDate')}</Label>
            <Input type="date" value={memoryDate} onChange={(e) => setMemoryDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.titleOptional')}</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('memories.titlePlaceholder')} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t('memories.captionOptional')}</Label>
            <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('memories.captionPlaceholder')} className="min-h-[72px]" />
          </div>
        </div>

        <Button className="w-full teal-btn-primary gap-2 h-10 rounded-lg" disabled={submitting || !file} onClick={() => void handleSubmit()}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {submitting ? t('common.saving') : t('memories.saveMemory')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
