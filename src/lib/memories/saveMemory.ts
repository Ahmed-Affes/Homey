import { randomUUID } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { emitHouseholdNotification } from '@/lib/notifications/server'
import {
  buildMemoryStoragePath,
  extFromMemoryFile,
  inferMemoryMediaType,
  MEMORY_LIMITS,
  MEMORY_BUCKET,
  type MemoryWithUrl,
} from '@/lib/memories/memoryHelpers'
import { attachSignedUrls, thumbStoragePath } from '@/lib/memories/memoryServer'
import { extractMetadataFromBuffer } from '@/lib/memories/extractMetadata'
import type { MemoryMediaType } from '@/types/database'

type SaveMemoryInput = {
  supabase: SupabaseClient
  userId: string
  householdId: string
  authorName: string | null
  buffer: Buffer
  fileName: string
  mimeType: string
  memoryDate?: string | null
  title?: string | null
  caption?: string | null
  mediaType?: MemoryMediaType | null
  skipNotification?: boolean
  latitude?: number | null
  longitude?: number | null
  locationName?: string | null
  searchTags?: string[]
  thumbBuffer?: Buffer | null
}

export async function saveMemoryFromBuffer(input: SaveMemoryInput): Promise<MemoryWithUrl> {
  const {
    supabase,
    userId,
    householdId,
    authorName,
    buffer,
    fileName,
    mimeType,
    title,
    caption,
    skipNotification,
  } = input

  const inferred = input.mediaType ?? inferMemoryMediaType(mimeType, fileName)
  if (!inferred) throw new Error('Unsupported file type')

  const fileSize = buffer.byteLength
  if (fileSize === 0) throw new Error('File is empty')
  const max = MEMORY_LIMITS[inferred]
  if (fileSize > max) {
    const mb = Math.round(max / (1024 * 1024))
    throw new Error(`File is too large (max ${mb} MB for ${inferred})`)
  }

  let memoryDate = input.memoryDate?.trim()
  let latitude = input.latitude ?? null
  let longitude = input.longitude ?? null
  let locationName = input.locationName?.trim() || null
  let contentHash: string | null = null

  const extracted = await extractMetadataFromBuffer(buffer, fileName, mimeType)
  contentHash = extracted.contentHash
  if (latitude == null && extracted.latitude != null) latitude = extracted.latitude
  if (longitude == null && extracted.longitude != null) longitude = extracted.longitude
  if (!locationName && extracted.locationName) locationName = extracted.locationName

  if (!memoryDate || Number.isNaN(Date.parse(memoryDate))) {
    memoryDate = extracted.memoryDate
  } else {
    memoryDate = new Date(memoryDate).toISOString().slice(0, 10)
  }

  const ext = extFromMemoryFile(
    { name: fileName, type: mimeType, size: fileSize } as File,
    inferred
  )
  const storagePath = buildMemoryStoragePath(householdId, ext, randomUUID())
  const contentType = mimeType || (inferred === 'photo' ? 'image/jpeg' : inferred === 'video' ? 'video/mp4' : 'audio/webm')

  const admin = createAdminClient()
  const { error: uploadErr } = await supabase.storage.from(MEMORY_BUCKET).upload(storagePath, buffer, {
    contentType,
    upsert: false,
  })

  if (uploadErr) {
    const retry = await admin.storage.from(MEMORY_BUCKET).upload(storagePath, buffer, {
      contentType,
      upsert: false,
    })
    if (retry.error) throw retry.error
  }

  if (input.thumbBuffer && inferred === 'photo') {
    const thumbPath = thumbStoragePath(storagePath)
    await admin.storage.from(MEMORY_BUCKET).upload(thumbPath, input.thumbBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
    })
  }

  const searchTags = input.searchTags?.length ? input.searchTags : null

  const { data: row, error: insertErr } = await admin
    .from('memory_entries')
    .insert({
      household_id: householdId,
      created_by: userId,
      media_type: inferred,
      storage_path: storagePath,
      title: title?.trim() || null,
      caption: caption?.trim() || null,
      memory_date: memoryDate,
      latitude,
      longitude,
      location_name: locationName,
      content_hash: contentHash,
      search_tags: searchTags,
    })
    .select('*')
    .single()

  if (insertErr) {
    await admin.storage.from(MEMORY_BUCKET).remove([storagePath])
    throw insertErr
  }

  const [memory] = await attachSignedUrls(supabase, [row], new Map([[userId, authorName]]))

  if (!skipNotification) {
    await emitHouseholdNotification({
      householdId,
      type: 'memory.added',
      actorUserId: userId,
      actorName: authorName || 'Someone',
      metadata: { title: title || inferred },
      excludeUserIds: [userId],
      link: '/memories',
    })
  }

  return memory
}
