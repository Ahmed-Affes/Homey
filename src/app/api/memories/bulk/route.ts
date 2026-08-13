import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import { saveMemoryFromBuffer } from '@/lib/memories/saveMemory'
import { titleFromFileName } from '@/lib/memories/extractMetadata'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

const MAX_BATCH = 30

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

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, user, profile } = ctx
    const form = await request.formData()
    const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)

    if (files.length === 0) {
      return NextResponse.json({ error: 'Add at least one photo or video' }, { status: 400 })
    }
    if (files.length > MAX_BATCH) {
      return NextResponse.json({ error: `Maximum ${MAX_BATCH} files per import` }, { status: 400 })
    }

    const memories: MemoryWithUrl[] = []
    const errors: { file: string; error: string }[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const memoryDate = String(form.get(`memoryDate_${i}`) || form.get('memoryDate') || '').trim()
      const title = String(form.get(`title_${i}`) || '').trim() || titleFromFileName(file.name)
      const caption = String(form.get(`caption_${i}`) || '').trim()
      const story = String(form.get(`story_${i}`) || '').trim()
      const locationName = String(form.get(`locationName_${i}`) || '').trim()
      const latRaw = String(form.get(`latitude_${i}`) || '').trim()
      const lngRaw = String(form.get(`longitude_${i}`) || '').trim()
      const tagsRaw = String(form.get(`tags_${i}`) || '').trim()
      const taggedRaw = String(form.get(`taggedUserIds_${i}`) || '').trim()
      const thumb = form.get(`thumb_${i}`)

      let taggedUserIds: string[] = []
      if (taggedRaw) {
        try {
          const parsed = JSON.parse(taggedRaw)
          if (Array.isArray(parsed)) taggedUserIds = parsed.map(String).slice(0, 20)
        } catch {
          // ignore bad payload
        }
      }

      const latitude = latRaw ? parseFloat(latRaw) : null
      const longitude = lngRaw ? parseFloat(lngRaw) : null

      try {
        const buffer = Buffer.from(await file.arrayBuffer())
        let thumbBuffer: Buffer | null = null
        if (thumb instanceof File && thumb.size > 0) {
          thumbBuffer = Buffer.from(await thumb.arrayBuffer())
        }

        const memory = await saveMemoryFromBuffer({
          supabase,
          userId: user.id,
          householdId: profile.household_id,
          authorName: profile.full_name,
          buffer,
          fileName: file.name,
          mimeType: file.type,
          memoryDate: memoryDate || null,
          title,
          caption: caption || null,
          story: story || null,
          locationName: locationName || null,
          latitude: Number.isFinite(latitude) ? latitude : null,
          longitude: Number.isFinite(longitude) ? longitude : null,
          searchTags: tagsRaw ? tagsRaw.split(/[,#]/).map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20) : undefined,
          thumbBuffer,
          skipNotification: i < files.length - 1,
        })
        if (taggedUserIds.length) {
          const admin = createAdminClient()
          await applyPersonTags(admin, memory.id, user.id, taggedUserIds)
        }
        memories.push(memory)
      } catch (err: unknown) {
        errors.push({
          file: file.name,
          error: err instanceof Error ? err.message : 'Upload failed',
        })
      }
    }

    if (memories.length === 0) {
      return NextResponse.json(
        { error: errors[0]?.error || 'No files could be imported', errors },
        { status: 400 }
      )
    }

    return NextResponse.json({ memories, imported: memories.length, failed: errors.length, errors })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bulk import failed' },
      { status: 500 }
    )
  }
}
