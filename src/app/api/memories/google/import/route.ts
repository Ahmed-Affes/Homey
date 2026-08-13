import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import { saveMemoryFromBuffer } from '@/lib/memories/saveMemory'
import type { MemoryMediaType } from '@/types/database'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

const PICKER_BASE = 'https://photospicker.googleapis.com/v1'

type GoogleMediaItem = {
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

async function listPickerMediaItems(accessToken: string, sessionId: string): Promise<GoogleMediaItem[]> {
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

function resolveMediaItem(item: GoogleMediaItem) {
  const baseUrl = item.mediaFile?.baseUrl || item.baseUrl
  const mimeType = item.mediaFile?.mimeType || item.mimeType || 'image/jpeg'
  const fileName = item.mediaFile?.filename || item.filename || `google-photo-${item.id || 'file'}.jpg`
  const creationTime = item.mediaFile?.mediaFileMetadata?.creationTime
  const memoryDate = creationTime ? new Date(creationTime).toISOString().slice(0, 10) : null
  const mediaType: MemoryMediaType =
    item.type === 'VIDEO' || mimeType.startsWith('video/') ? 'video' : 'photo'
  return { baseUrl, mimeType, fileName, memoryDate, mediaType }
}

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { accessToken, sessionId } = await request.json()
    if (!accessToken || !sessionId) {
      return NextResponse.json({ error: 'accessToken and sessionId required' }, { status: 400 })
    }

    const { supabase, user, profile } = ctx
    const mediaItems = await listPickerMediaItems(accessToken, sessionId)

    if (mediaItems.length === 0) {
      return NextResponse.json({ error: 'No photos selected' }, { status: 400 })
    }

    const memories: MemoryWithUrl[] = []
    const errors: { file: string; error: string }[] = []

    for (let i = 0; i < mediaItems.length; i++) {
      const item = mediaItems[i]
      const { baseUrl, mimeType, fileName, memoryDate, mediaType } = resolveMediaItem(item)
      if (!baseUrl) {
        errors.push({ file: fileName, error: 'Missing download URL' })
        continue
      }

      try {
        const downloadUrl = mediaType === 'video' ? baseUrl : `${baseUrl}=d`
        const res = await fetch(downloadUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        if (!res.ok) throw new Error(`Download failed (${res.status})`)

        const buffer = Buffer.from(await res.arrayBuffer())
        const memory = await saveMemoryFromBuffer({
          supabase,
          userId: user.id,
          householdId: profile.household_id,
          authorName: profile.full_name,
          buffer,
          fileName,
          mimeType,
          memoryDate,
          mediaType,
          skipNotification: i < mediaItems.length - 1,
        })
        memories.push(memory)
      } catch (err: unknown) {
        errors.push({
          file: fileName,
          error: err instanceof Error ? err.message : 'Import failed',
        })
      }
    }

    if (memories.length === 0) {
      return NextResponse.json(
        { error: errors[0]?.error || 'Could not import any photos', errors },
        { status: 400 }
      )
    }

    return NextResponse.json({ memories, imported: memories.length, failed: errors.length, errors })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Photos import failed' },
      { status: 500 }
    )
  }
}
