'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  FolderOpen,
  ImagePlus,
  Loader2,
  Upload,
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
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

const ACCEPT_MEDIA = 'image/*,video/mp4,video/webm,video/quicktime'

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
  const google = useGooglePhotosToken()
  const googleAbortRef = useRef<AbortController | null>(null)
  const googleAccessTokenRef = useRef<string | null>(null)
  const googleSessionIdRef = useRef<string | null>(null)

  const [queue, setQueue] = useState<ImportReviewItem[]>([])
  const [reviewOpen, setReviewOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [googleImporting, setGoogleImporting] = useState(false)
  const [googlePhase, setGooglePhase] = useState<'idle' | 'pick' | 'prepare'>('idle')
  const [googlePickerUri, setGooglePickerUri] = useState<string | null>(null)

  const reset = useCallback(() => {
    setQueue((prev) => {
      prev.forEach((q) => { if (q.preview?.startsWith('blob:')) URL.revokeObjectURL(q.preview) })
      return []
    })
    setReviewOpen(false)
    setDragOver(false)
    setGooglePhase('idle')
    setGooglePickerUri(null)
    googleAccessTokenRef.current = null
    googleSessionIdRef.current = null
    googleAbortRef.current?.abort()
    googleAbortRef.current = null
    if (fileRef.current) fileRef.current.value = ''
    if (folderRef.current) folderRef.current.value = ''
  }, [])

  useEffect(() => {
    if (!open && !reviewOpen) {
      reset()
    } else if (!open && reviewOpen) {
      setDragOver(false)
      setGoogleImporting(false)
      setGooglePhase('idle')
      setGooglePickerUri(null)
      googleAbortRef.current?.abort()
      googleAbortRef.current = null
      if (fileRef.current) fileRef.current.value = ''
      if (folderRef.current) folderRef.current.value = ''
    }
  }, [open, reviewOpen, reset])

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
      if (!mediaType || mediaType === 'audio') continue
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
        latitude: null,
        longitude: null,
        tags: '',
        taggedUserIds: [],
        hasLocation,
      })
    }

    if (next.length === 0) return

    setQueue((prev) => [...prev, ...next].slice(0, 30))
    setReviewOpen(true)
    onOpenChange(false)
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

  const finishImport = async (imported: MemoryWithUrl[]) => {
    await addMemoriesToAlbum(imported.map((m) => m.id))
    if (imported.length === 1) onUploaded(imported[0])
    else if (imported.length > 1 && onBulkUploaded) onBulkUploaded(imported)
    else if (imported.length > 0) onUploaded(imported[0])
    setReviewOpen(false)
    onOpenChange(false)
  }

  const uploadQueue = async () => {
    if (queue.length === 0) return
    setSubmitting(true)
    try {
      const fileItems = queue.filter((q) => q.file)
      const googleItems = queue.filter((q) => q.googleSource)
      const allImported: MemoryWithUrl[] = []

      if (fileItems.length > 0) {
        const form = new FormData()
        fileItems.forEach((item, i) => {
          form.append('files', item.file!)
          form.append(`memoryDate_${i}`, item.memoryDate)
          if (item.title) form.append(`title_${i}`, item.title)
          if (item.caption) form.append(`caption_${i}`, item.caption)
          if (item.story) form.append(`story_${i}`, item.story)
          if (item.locationName) form.append(`locationName_${i}`, item.locationName)
          if (item.latitude != null) form.append(`latitude_${i}`, String(item.latitude))
          if (item.longitude != null) form.append(`longitude_${i}`, String(item.longitude))
          if (item.tags) form.append(`tags_${i}`, item.tags)
          if (item.taggedUserIds.length) form.append(`taggedUserIds_${i}`, JSON.stringify(item.taggedUserIds))
          if (item.thumbFile) form.append(`thumb_${i}`, item.thumbFile)
        })

        const res = await fetch('/api/memories/bulk', { method: 'POST', body: form })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || t('memories.uploadFailed'))
        allImported.push(...((json.memories ?? []) as MemoryWithUrl[]))
        if (json.failed > 0) toast.warning(t('memories.bulkPartialFail', { n: json.failed }))
      }

      if (googleItems.length > 0) {
        const accessToken = googleAccessTokenRef.current
        const sessionId = googleSessionIdRef.current
        if (!accessToken || !sessionId) throw new Error(t('memories.googleFailed'))

        const importRes = await fetch('/api/memories/google/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken,
            sessionId,
            items: googleItems.map((q) => ({
              mediaItemId: q.googleSource!.mediaItemId,
              title: q.title,
              caption: q.caption,
              story: q.story,
              memoryDate: q.memoryDate,
              locationName: q.locationName,
              latitude: q.latitude,
              longitude: q.longitude,
              tags: q.tags,
              taggedUserIds: q.taggedUserIds,
            })),
          }),
        })
        const importJson = await importRes.json()
        if (!importRes.ok) throw new Error(importJson.error || t('memories.googleFailed'))
        allImported.push(...((importJson.memories ?? []) as MemoryWithUrl[]))
        if (importJson.failed > 0) toast.warning(t('memories.bulkPartialFail', { n: importJson.failed }))
      }

      toast.success(t('memories.bulkUploaded', { n: allImported.length }))
      googleAccessTokenRef.current = null
      googleSessionIdRef.current = null
      await finishImport(allImported)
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
      setGooglePhase('prepare')

      const prepareRes = await fetch('/api/memories/google/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken, sessionId: sessionJson.sessionId }),
        signal: abort.signal,
      })
      const prepareJson = await prepareRes.json()
      if (!prepareRes.ok) throw new Error(prepareJson.error || t('memories.googleFailed'))

      googleAccessTokenRef.current = accessToken
      googleSessionIdRef.current = sessionJson.sessionId

      const next: ImportReviewItem[] = []
      for (const item of (prepareJson.items ?? []).slice(0, 30)) {
        let preview: string | null = null
        if (item.mediaType === 'photo' && item.previewUrl) {
          try {
            const previewController = new AbortController()
            const onParentAbort = () => previewController.abort()
            abort.signal.addEventListener('abort', onParentAbort)
            const previewTimeout = setTimeout(() => previewController.abort(), 12000)
            try {
              const imgRes = await fetch(item.previewUrl, {
                headers: { Authorization: `Bearer ${accessToken}` },
                signal: previewController.signal,
              })
              if (imgRes.ok) {
                const blob = await imgRes.blob()
                preview = URL.createObjectURL(blob)
              }
            } finally {
              clearTimeout(previewTimeout)
              abort.signal.removeEventListener('abort', onParentAbort)
            }
          } catch {
            preview = item.previewUrl
          }
        }

        next.push({
          id: crypto.randomUUID(),
          file: null,
          thumbFile: null,
          preview,
          googleSource: {
            mediaItemId: item.mediaItemId,
            mimeType: item.mimeType,
            fileName: item.fileName,
          },
          mediaType: item.mediaType,
          memoryDate: item.memoryDate,
          title: titleFromFileName(item.fileName) || '',
          caption: '',
          story: '',
          locationName: '',
          latitude: null,
          longitude: null,
          tags: '',
          taggedUserIds: [],
          hasLocation: false,
        })
      }

      if (next.length === 0) throw new Error(t('memories.googleFailed'))

      setQueue(next)
      setReviewOpen(true)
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

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    void addFiles(e.dataTransfer.files)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="rounded-xl max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-indigo-500" />
              {t('memories.importTitle')}
            </DialogTitle>
          </DialogHeader>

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
              ) : googlePhase === 'prepare' ? (
                <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3">
                  <p className="text-xs text-foreground flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                    {t('memories.googlePreparing')}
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
          </div>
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
