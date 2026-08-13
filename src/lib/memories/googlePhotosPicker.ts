import type { MemoryMediaType } from '@/types/database'

const PICKER_BASE = 'https://photospicker.googleapis.com/v1'

export type GoogleMediaItem = {
  id?: string
  type?: string
  mimeType?: string
  filename?: string
  baseUrl?: string
  mediaFile?: {
    baseUrl?: string
    mimeType?: string
    filename?: string
    mediaFileMetadata?: { creationTime?: string }
  }
}

export async function listPickerMediaItems(accessToken: string, sessionId: string): Promise<GoogleMediaItem[]> {
  const items: GoogleMediaItem[] = []
  let pageToken: string | undefined

  do {
    const url = new URL(`${PICKER_BASE}/mediaItems`)
    url.searchParams.set('sessionId', sessionId)
    url.searchParams.set('pageSize', '100')
    if (pageToken) url.searchParams.set('pageToken', pageToken)

    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error?.message || 'Could not list Google Photos items')

    items.push(...(json.mediaItems ?? []))
    pageToken = json.nextPageToken
  } while (pageToken)

  return items
}

export function resolveMediaItem(item: GoogleMediaItem) {
  const baseUrl = item.mediaFile?.baseUrl || item.baseUrl
  const mimeType = item.mediaFile?.mimeType || item.mimeType || 'image/jpeg'
  const fileName = item.mediaFile?.filename || item.filename || `google-photo-${item.id || 'file'}.jpg`
  const creationTime = item.mediaFile?.mediaFileMetadata?.creationTime
  const memoryDate = creationTime ? new Date(creationTime).toISOString().slice(0, 10) : null
  const mediaType: MemoryMediaType =
    item.type === 'VIDEO' || mimeType.startsWith('video/') ? 'video' : 'photo'
  const mediaItemId = item.id || ''
  return { baseUrl, mimeType, fileName, memoryDate, mediaType, mediaItemId }
}

export function googlePreviewUrl(baseUrl: string, mediaType: MemoryMediaType): string {
  if (mediaType === 'video') return baseUrl
  return `${baseUrl}=w800-h800`
}
