'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  FolderOpen,
  ImagePlus,
  Loader2,
  Mic,
  Square,
  Upload,
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { compressImageFile } from '@/lib/tasks/imageCompress'
import {
  extractDateFromFile,
  extractMetadataFromFile,
  inferMediaTypeFromFile,
  titleFromFileName,
} from '@/lib/memories/extractMetadata'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import type { ImportReviewItem } from '@/lib/memories/importReviewTypes'
import { pollGooglePickerSession, useGooglePhotosToken } from '@/lib/memories/useGooglePhotosToken'
import { MemoryImportReviewDialog } from '@/components/memories/MemoryImportReviewDialog'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

interface MemoryUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUploaded: (memory: MemoryWithUrl) => void
  onBulkUploaded?: (memories: MemoryWithUrl[]) => void
  albumId?: string | null
}

const ACCEPT_MEDIA = 'image/*,video/mp4,video/webm,video/quicktime,audio/webm,audio/mp4,audio/mpeg,audio/ogg,audio/wav,audio/x-m4a'

export function MemoryUploadDialog({
  open,
  onOpenChange,
  onUploaded,
  onBulkUploaded,
  albumId,
}: MemoryUploadDialogProps) {
  const { t } = useTranslation()
  const { members } = useHouseholdStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const google = useGooglePhotosToken()

  const [mode, setMode] = useState<'import' | 'voice'>('import')
  const [queue, setQueue] = useState<ImportReviewItem[]>([])
  const [reviewOpen, setReviewOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [googleImporting, setGoogleImporting] = useState(false)
  const [googlePhase, setGooglePhase] = useState<'idle' | 'pick' | 'import'>('idle')
  const [googlePickerUri, setGooglePickerUri] = useState<string | null>(null)
  const googleAbortRef = useRef<AbortController | null>(null)
  const [recording, setRecording] = useState(false)
  const [voiceFile, setVoiceFile] = useState<File | null>(null)
  const [voiceTitle, setVoiceTitle] = useState('')
  const [voiceCaption, setVoiceCaption] = useState('')
  const [voiceDate, setVoiceDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [voiceLocation, setVoiceLocation] = useState('')
  const [voiceTags, setVoiceTags] = useState('')
  const voiceFileRef = useRef<HTMLInputElement>(null)

  const reset = useCallback(() => {
    setQueue((prev) => {
      prev.forEach((q) => { if (q.preview) URL.revokeObjectURL(q.preview) })
      return []
    })
    setReviewOpen(false)
    setVoiceFile(null)
    setVoiceTitle('')
    setVoiceCaption('')
    setVoiceDate(new Date().toISOString().slice(0, 10))
    setVoiceLocation('')
    setVoiceTags('')
    setRecording(false)
    setMode('import')
    setDragOver(false)
    setGooglePhase('idle')
    setGooglePickerUri(null)
    googleAbortRef.current?.abort()
    googleAbortRef.current = null
    if (fileRef.current) fileRef.current.value = ''
    if (folderRef.current) folderRef.current.value = ''
  }, [])

  useEffect(() => {
    if (!open) reset()
  }, [open, reset])

  const addFiles = async (list: FileList | File[]) => {
    const files = [...list].filter((f) => inferMediaTypeFromFile(f))
    if (files.length === 0) {
      toast.error(t('memories.unsupportedFiles'))
      return
    }

    const next: ImportReviewItem[] = []
    for (const raw of files.slice(0, 30)) {
      let file = raw
      const mediaType = inferMediaTypeFromFile(raw)
      if (!mediaType) continue
      if (mediaType === 'photo') file = await compressImageFile(raw, 2400, 0.88)

      let memoryDate: string
      let hasLocation = false
      if (mediaType === 'photo') {
        const meta = await extractMetadataFromFile(file)
        memoryDate = meta.memoryDate
        hasLocation = meta.latitude != null && meta.longitude != null
      } else {
        memoryDate = await extractDateFromFile(file)
      }

      let thumbFile: File | null = null
      if (mediaType === 'photo') thumbFile = await compressImageFile(raw, 480, 0.75)
      const preview = mediaType === 'photo' || mediaType === 'video' ? URL.createObjectURL(file) : null

      next.push({
        id: crypto.randomUUID(),
        file,
        thumbFile,
        preview,
        mediaType,
        memoryDate,
        title: titleFromFileName(raw.name) || '',
        caption: '',
        story: '',
        locationName: '',
        tags: '',
        taggedUserIds: [],
        hasLocation,
      })
    }

    if (next.length === 0) return

    setQueue((prev) => [...prev, ...next].slice(0, 30))
    setReviewOpen(true)
    if (fileRef.current) fileRef.current.value = ''
    if (folderRef.current) folderRef.current.value = ''
  }

  const addMemoriesToAlbum = async (memoryIds: string[]) => {
    if (!albumId || memoryIds.length === 0) return
    await fetch(`/api/memories/albums/${albumId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memoryIds, action: 'copy' }),
    })
  }

  const uploadQueue = async () => {
    if (queue.length === 0) return
    setSubmitting(true)
    try {
      const form = new FormData()
      queue.forEach((item, i) => {
        form.append('files', item.file)
        form.append(`memoryDate_${i}`, item.memoryDate)
        if (item.title) form.append(`title_${i}`, item.title)
        if (item.caption) form.append(`caption_${i}`, item.caption)
        if (item.story) form.append(`story_${i}`, item.story)
        if (item.locationName) form.append(`locationName_${i}`, item.locationName)
        if (item.tags) form.append(`tags_${i}`, item.tags)
        if (item.taggedUserIds.length) form.append(`taggedUserIds_${i}`, JSON.stringify(item.taggedUserIds))
        if (item.thumbFile) form.append(`thumb_${i}`, item.thumbFile)
      })

      const res = await fetch('/api/memories/bulk', { method: 'POST', body: form })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.uploadFailed'))

      const imported = (json.memories ?? []) as MemoryWithUrl[]
      await addMemoriesToAlbum(imported.map((m) => m.id))
      if (imported.length === 1) onUploaded(imported[0])
      else if (imported.length > 1 && onBulkUploaded) onBulkUploaded(imported)
      else if (imported.length > 0) onUploaded(imported[0])

      toast.success(t('memories.bulkUploaded', { n: json.imported ?? imported.length }))
      if (json.failed > 0) toast.warning(t('memories.bulkPartialFail', { n: json.failed }))
      setReviewOpen(false)
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.uploadFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const cancelGoogleImport = () => {
    googleAbortRef.current?.abort()
    googleAbortRef.current = null
    setGoogleImporting(false)
    setGooglePhase('idle')
    setGooglePickerUri(null)
  }

  const importFromGooglePhotos = async () => {
    if (!google.configured) {
      toast.error(t('memories.googleNotConfigured'))
      return
    }
    googleAbortRef.current?.abort()
    const abort = new AbortController()
    googleAbortRef.current = abort

    setGoogleImporting(true)
    setGooglePhase('pick')
    setGooglePickerUri(null)
    try {
      const accessToken = await google.requestToken()
      if (abort.signal.aborted) return

      const sessionRes = await fetch('/api/memories/google/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
        signal: abort.signal,
      })
      const sessionJson = await sessionRes.json()
      if (!sessionRes.ok) throw new Error(sessionJson.error || t('memories.googleFailed'))

      const pickerUri = sessionJson.pickerUri as string
      setGooglePickerUri(pickerUri)
      window.open(pickerUri, '_blank', 'noopener,noreferrer')

      if (sessionJson.mediaItemsSet !== true) {
        await pollGooglePickerSession(
          sessionJson.sessionId,
          accessToken,
          sessionJson.pollIntervalMs ?? 3000,
          { signal: abort.signal, timeoutMs: sessionJson.pollTimeoutMs }
        )
      }

      if (abort.signal.aborted) return
      setGooglePhase('import')

      const importRes = await fetch('/api/memories/google/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken, sessionId: sessionJson.sessionId }),
        signal: abort.signal,
      })
      const importJson = await importRes.json()
      if (!importRes.ok) throw new Error(importJson.error || t('memories.googleFailed'))

      const imported = (importJson.memories ?? []) as MemoryWithUrl[]
      await addMemoriesToAlbum(imported.map((m) => m.id))
      if (imported.length === 1) onUploaded(imported[0])
      else if (imported.length > 1 && onBulkUploaded) onBulkUploaded(imported)
      else if (imported.length > 0) onUploaded(imported[0])

      toast.success(t('memories.googleImported', { n: importJson.imported ?? imported.length }))
      onOpenChange(false)
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      const msg = err instanceof Error ? err.message : t('memories.googleFailed')
      if (/invalid_client|origin|401/i.test(msg)) {
        toast.error(t('memories.googleAuthError'))
      } else if (/timed out/i.test(msg)) {
        toast.error(t('memories.googleTimedOut'))
      } else {
        toast.error(msg)
      }
    } finally {
      if (googleAbortRef.current === abort) {
        googleAbortRef.current = null
      }
      setGoogleImporting(false)
      setGooglePhase('idle')
      setGooglePickerUri(null)
    }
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
        setVoiceFile(new File([blob], `voice-memory.${ext}`, { type: mime }))
        if (!voiceTitle) setVoiceTitle(t('memories.voiceDefaultTitle'))
      }
      recorder.start()
      setRecording(true)
    } catch {
      toast.error(t('memories.micDenied'))
    }
  }

  const stopRecording = () => {
    const rec = mediaRecorderRef.current
    if (rec && rec.state !== 'inactive') rec.stop()
    setRecording(false)
  }

  const uploadVoice = async () => {
    if (!voiceFile) return
    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('file', voiceFile)
      form.append('mediaType', 'audio')
      form.append('memoryDate', voiceDate)
      if (voiceTitle.trim()) form.append('title', voiceTitle.trim())
      if (voiceCaption.trim()) form.append('caption', voiceCaption.trim())
      if (voiceLocation.trim()) form.append('locationName', voiceLocation.trim())
      if (voiceTags.trim()) form.append('tags', voiceTags.trim())

      const res = await fetch('/api/memories', { method: 'POST', body: form })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || t('memories.uploadFailed'))
      if (!json.memory) throw new Error(t('memories.uploadFailed'))

      await addMemoriesToAlbum([json.memory.id])
      toast.success(t('memories.uploaded'))
      onUploaded(json.memory)
      onOpenChange(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('memories.uploadFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const importVoiceFile = (list: FileList | null) => {
    const file = list?.[0]
    if (!file || !inferMediaTypeFromFile(file)) {
      toast.error(t('memories.unsupportedFiles'))
      return
    }
    setVoiceFile(file)
    if (!voiceTitle) setVoiceTitle(titleFromFileName(file.name) || t('memories.voiceDefaultTitle'))
    if (voiceFileRef.current) voiceFileRef.current.value = ''
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    void addFiles(e.dataTransfer.files)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="rounded-xl max-w-xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('memories.importTitle')}</DialogTitle>
          </DialogHeader>

          <div className="flex gap-2 p-1 rounded-xl bg-secondary/50 border border-border/60">
            {(['import', 'voice'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMode(tab)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors',
                  mode === tab
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab === 'import' ? <ImagePlus className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {tab === 'import' ? t('memories.tabImport') : t('memories.tabVoice')}
              </button>
            ))}
          </div>

          {mode === 'import' ? (
            <div className="space-y-4">
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                className={cn(
                  'rounded-xl border-2 border-dashed p-8 flex flex-col items-center gap-3 transition-colors',
                  dragOver
                    ? 'border-indigo-500/60 bg-indigo-500/10'
                    : 'border-border/80 bg-secondary/30 hover:bg-secondary/50 hover:border-indigo-500/40'
                )}
              >
                <Upload className="h-9 w-9 text-indigo-500" />
                <div className="text-center space-y-1">
                  <p className="text-sm font-medium">{t('memories.dropHint')}</p>
                  <p className="text-xs text-muted-foreground">{t('memories.autoDateHint')}</p>
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  <input ref={fileRef} type="file" accept={ACCEPT_MEDIA} multiple className="hidden" onChange={(e) => void addFiles(e.target.files ?? [])} />
                  <input ref={folderRef} type="file" {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)} multiple className="hidden" onChange={(e) => void addFiles(e.target.files ?? [])} />
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => fileRef.current?.click()}>
                    <Camera className="h-3.5 w-3.5" /> {t('memories.browseFiles')}
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => folderRef.current?.click()}>
                    <FolderOpen className="h-3.5 w-3.5" /> {t('memories.browseFolder')}
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2">
                <p className="text-xs font-medium text-foreground">{t('memories.connectSources')}</p>
                {googlePhase === 'pick' ? (
                  <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3 space-y-2">
                    <p className="text-xs text-foreground flex items-start gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 mt-0.5 text-indigo-500" />
                      {t('memories.googleWaitingPick')}
                    </p>
                    {googlePickerUri && (
                      <a
                        href={googlePickerUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center h-8 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-secondary/80 transition-colors"
                      >
                        {t('memories.googleReopenPicker')}
                      </a>
                    )}
                    <Button type="button" variant="ghost" size="sm" className="w-full h-8 text-xs" onClick={cancelGoogleImport}>
                      {t('memories.googleCancelWait')}
                    </Button>
                  </div>
                ) : googlePhase === 'import' ? (
                  <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3">
                    <p className="text-xs text-foreground flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                      {t('memories.googleImporting')}
                    </p>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full gap-2 h-9"
                    disabled={googleImporting || !google.configured}
                    onClick={() => void importFromGooglePhotos()}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="https://www.gstatic.com/images/branding/product/2x/photos_2020q4_48dp.png" alt="" className="h-4 w-4" />
                    {t('memories.importGooglePhotos')}
                  </Button>
                )}
                <Button type="button" variant="outline" className="w-full gap-2 h-9 opacity-60" disabled title={t('memories.icloudComingSoon')}>
                  {t('memories.importIcloud')}
                </Button>
              </div>

              {queue.length > 0 && (
                <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-foreground">{t('memories.queueCount', { n: queue.length })}</p>
                  <Button type="button" size="sm" className="h-8 text-xs teal-btn-primary" onClick={() => setReviewOpen(true)}>
                    {t('memories.reviewDetails')}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 py-6 rounded-xl border border-border/60 bg-secondary/20">
                {!recording ? (
                  <Button type="button" variant="outline" className="gap-2" onClick={() => void startRecording()}>
                    <Mic className="h-4 w-4" /> {t('memories.recordVoice')}
                  </Button>
                ) : (
                  <Button type="button" variant="destructive" className="gap-2" onClick={stopRecording}>
                    <Square className="h-4 w-4 fill-current" /> {t('memories.stopRecording')}
                  </Button>
                )}
                <span className="text-[11px] text-muted-foreground">{t('memories.voiceOrImport')}</span>
                <input
                  ref={voiceFileRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => importVoiceFile(e.target.files)}
                />
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => voiceFileRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" /> {t('memories.importVoiceFile')}
                </Button>
                {voiceFile && <p className="text-xs text-muted-foreground">{voiceFile.name}</p>}
              </div>

              {voiceFile && (
                <div className="grid gap-2 rounded-lg border border-border/60 p-3 bg-secondary/20">
                  <p className="text-xs font-medium text-foreground">{t('memories.reviewDetails')}</p>
                  <Input value={voiceTitle} onChange={(e) => setVoiceTitle(e.target.value)} placeholder={t('memories.titlePlaceholder')} className="h-8 text-xs" />
                  <Input value={voiceCaption} onChange={(e) => setVoiceCaption(e.target.value)} placeholder={t('memories.captionPlaceholder')} className="h-8 text-xs" />
                  <Input value={voiceLocation} onChange={(e) => setVoiceLocation(e.target.value)} placeholder={t('memories.locationPlaceholder')} className="h-8 text-xs" />
                  <div className="grid grid-cols-2 gap-2">
                    <Input type="date" value={voiceDate} onChange={(e) => setVoiceDate(e.target.value)} className="h-8 text-xs" />
                    <Input value={voiceTags} onChange={(e) => setVoiceTags(e.target.value)} placeholder={t('memories.tagsPlaceholder')} className="h-8 text-xs" />
                  </div>
                </div>
              )}

              <Button
                className="w-full teal-btn-primary gap-2 h-10 rounded-lg"
                disabled={submitting || !voiceFile}
                onClick={() => void uploadVoice()}
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {submitting ? t('common.saving') : t('memories.saveMemory')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MemoryImportReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        items={queue}
        onChange={setQueue}
        onConfirm={() => void uploadQueue()}
        submitting={submitting}
        members={members}
      />
    </>
  )
}
