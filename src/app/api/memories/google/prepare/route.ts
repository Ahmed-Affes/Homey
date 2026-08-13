import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import {
  googlePreviewUrl,
  listPickerMediaItems,
  resolveMediaItem,
} from '@/lib/memories/googlePhotosPicker'

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { accessToken, sessionId } = await request.json()
    if (!accessToken || !sessionId) {
      return NextResponse.json({ error: 'accessToken and sessionId required' }, { status: 400 })
    }

    const mediaItems = await listPickerMediaItems(accessToken, sessionId)
    if (mediaItems.length === 0) {
      return NextResponse.json({ error: 'No photos selected' }, { status: 400 })
    }

    const items = mediaItems
      .map((item) => {
        const resolved = resolveMediaItem(item)
        if (!resolved.baseUrl || !resolved.mediaItemId) return null
        return {
          mediaItemId: resolved.mediaItemId,
          fileName: resolved.fileName,
          memoryDate: resolved.memoryDate ?? new Date().toISOString().slice(0, 10),
          mediaType: resolved.mediaType,
          mimeType: resolved.mimeType,
          previewUrl: googlePreviewUrl(resolved.baseUrl, resolved.mediaType),
        }
      })
      .filter(Boolean)

    if (items.length === 0) {
      return NextResponse.json({ error: 'Could not prepare selected photos' }, { status: 400 })
    }

    return NextResponse.json({ items })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Photos prepare failed' },
      { status: 500 }
    )
  }
}
