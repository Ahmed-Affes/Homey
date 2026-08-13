import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import { saveMemoryFromBuffer } from '@/lib/memories/saveMemory'
import {
  listPickerMediaItems,
  resolveMediaItem,
  type GoogleMediaItem,
} from '@/lib/memories/googlePhotosPicker'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

async function applyPersonTags(
  admin: ReturnType<typeof createAdminClient>,
  memoryId: string,
  taggedBy: string,
  userIds: string[]
) {
  if (userIds.length === 0) return
  await admin.from('memory_person_tags').insert(
    userIds.map((userId) => ({
      memory_id: memoryId,
      user_id: userId,
      tagged_by: taggedBy,
    }))
  )
}

type ImportMeta = {
  mediaItemId: string
  title?: string
  caption?: string
  story?: string
  memoryDate?: string
  locationName?: string
  latitude?: number | null
  longitude?: number | null
  tags?: string
  taggedUserIds?: string[]
}

function parseTags(tags?: string): string[] | undefined {
  if (!tags?.trim()) return undefined
  return tags
    .split(/[,#]/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20)
}

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = await request.json()
    const { accessToken, sessionId, items: reviewItems } = body as {
      accessToken: string
      sessionId: string
      items?: ImportMeta[]
    }

    if (!accessToken || !sessionId) {
      return NextResponse.json({ error: 'accessToken and sessionId required' }, { status: 400 })
    }

    const { supabase, user, profile } = ctx
    const mediaItems = await listPickerMediaItems(accessToken, sessionId)

    if (mediaItems.length === 0) {
      return NextResponse.json({ error: 'No photos selected' }, { status: 400 })
    }

    const metaById = new Map<string, ImportMeta>()
    if (Array.isArray(reviewItems)) {
      for (const item of reviewItems) {
        if (item.mediaItemId) metaById.set(item.mediaItemId, item)
      }
    }

    const toImport: { item: GoogleMediaItem; meta?: ImportMeta }[] = []
    if (metaById.size > 0) {
      for (const item of mediaItems) {
        const id = item.id
        if (id && metaById.has(id)) toImport.push({ item, meta: metaById.get(id) })
      }
    } else {
      for (const item of mediaItems) toImport.push({ item })
    }

    if (toImport.length === 0) {
      return NextResponse.json({ error: 'No matching photos to import' }, { status: 400 })
    }

    const memories: MemoryWithUrl[] = []
    const errors: { file: string; error: string }[] = []

    for (let i = 0; i < toImport.length; i++) {
      const { item, meta } = toImport[i]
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
          memoryDate: meta?.memoryDate ?? memoryDate,
          mediaType,
          title: meta?.title?.trim() || undefined,
          caption: meta?.caption?.trim() || undefined,
          story: meta?.story?.trim() || undefined,
          locationName: meta?.locationName?.trim() || undefined,
          latitude: meta?.latitude ?? undefined,
          longitude: meta?.longitude ?? undefined,
          searchTags: parseTags(meta?.tags),
          skipNotification: i < toImport.length - 1,
        })
        if (meta?.taggedUserIds?.length) {
          const admin = createAdminClient()
          await applyPersonTags(admin, memory.id, user.id, meta.taggedUserIds)
        }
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
