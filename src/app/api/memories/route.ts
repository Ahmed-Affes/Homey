import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { emitHouseholdNotification } from '@/lib/notifications/server'
import {
  buildMemoryStoragePath,
  extFromMemoryFile,
  inferMemoryMediaType,
  validateMemoryFile,
  MEMORY_BUCKET,
} from '@/lib/memories/memoryHelpers'
import { attachSignedUrls, getMemoryAuthContext } from '@/lib/memories/memoryServer'
import type { MemoryMediaType } from '@/types/database'

export async function GET(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile } = ctx
    const { searchParams } = new URL(request.url)
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '24', 10) || 24, 1), 60)
    const cursor = searchParams.get('cursor')
    const year = searchParams.get('year')
    const onThisDay = searchParams.get('onThisDay') === 'true'
    const mediaType = searchParams.get('mediaType')

    let query = supabase
      .from('memory_entries')
      .select('*')
      .eq('household_id', profile.household_id)
      .order('memory_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit + 1)

    if (cursor) query = query.lt('memory_date', cursor)
    if (year) {
      const y = parseInt(year, 10)
      if (!Number.isNaN(y)) {
        query = query.gte('memory_date', `${y}-01-01`).lte('memory_date', `${y}-12-31`)
      }
    }
    if (mediaType === 'photo' || mediaType === 'video' || mediaType === 'audio') {
      query = query.eq('media_type', mediaType)
    }

    if (onThisDay) {
      const { data, error } = await supabase.rpc('get_memories_on_this_day', {
        h_id: profile.household_id,
      })
      if (error) throw error
      const entries = data ?? []
      const authorIds = [...new Set(entries.map((e: { created_by: string }) => e.created_by))]
      const { data: authors } = authorIds.length
        ? await supabase.from('profiles').select('user_id, full_name').in('user_id', authorIds)
        : { data: [] }
      const authorMap = new Map((authors ?? []).map((a) => [a.user_id, a.full_name]))
      const memories = await attachSignedUrls(supabase, entries, authorMap)
      return NextResponse.json({ memories, hasMore: false, nextCursor: null, total: memories.length })
    }

    const { data, error } = await query
    if (error) throw error

    const rows = data ?? []
    const hasMore = rows.length > limit
    const entries = hasMore ? rows.slice(0, limit) : rows
    const nextCursor = hasMore ? entries[entries.length - 1]?.memory_date ?? null : null

    const authorIds = [...new Set(entries.map((e) => e.created_by))]
    const { data: authors } = authorIds.length
      ? await supabase.from('profiles').select('user_id, full_name').in('user_id', authorIds)
      : { data: [] }

    const authorMap = new Map((authors ?? []).map((a) => [a.user_id, a.full_name]))
    const memories = await attachSignedUrls(supabase, entries, authorMap)

    const { count: totalCount } = await supabase
      .from('memory_entries')
      .select('*', { count: 'exact', head: true })
      .eq('household_id', profile.household_id)

    return NextResponse.json({
      memories,
      hasMore,
      nextCursor,
      total: totalCount ?? 0,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load memories' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, user, profile } = ctx
    const form = await request.formData()
    const file = form.get('file')
    const title = String(form.get('title') || '').trim()
    const caption = String(form.get('caption') || '').trim()
    const memoryDate = String(form.get('memoryDate') || '').trim()
    const requestedType = String(form.get('mediaType') || '') as MemoryMediaType

    if (!(file instanceof File) || !file.size) {
      return NextResponse.json({ error: 'A media file is required' }, { status: 400 })
    }
    if (!memoryDate || Number.isNaN(Date.parse(memoryDate))) {
      return NextResponse.json({ error: 'A valid memory date is required' }, { status: 400 })
    }

    const inferred = inferMemoryMediaType(file.type, file.name)
    const mediaType = inferred ?? (['photo', 'video', 'audio'].includes(requestedType) ? requestedType : null)
    if (!mediaType) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 })
    }

    const validationError = validateMemoryFile(file, mediaType)
    if (validationError) return NextResponse.json({ error: validationError }, { status: 400 })

    const ext = extFromMemoryFile(file, mediaType)
    const storagePath = buildMemoryStoragePath(profile.household_id, ext, randomUUID())
    const buffer = Buffer.from(await file.arrayBuffer())
    const contentType = file.type || (mediaType === 'photo' ? 'image/jpeg' : mediaType === 'video' ? 'video/mp4' : 'audio/webm')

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

    const { data: row, error: insertErr } = await admin
      .from('memory_entries')
      .insert({
        household_id: profile.household_id,
        created_by: user.id,
        media_type: mediaType,
        storage_path: storagePath,
        title: title || null,
        caption: caption || null,
        memory_date: new Date(memoryDate).toISOString().slice(0, 10),
      })
      .select('*')
      .single()

    if (insertErr) {
      await admin.storage.from(MEMORY_BUCKET).remove([storagePath])
      throw insertErr
    }

    const [memory] = await attachSignedUrls(supabase, [row], new Map([[user.id, profile.full_name]]))

    await emitHouseholdNotification({
      householdId: profile.household_id,
      type: 'memory.added',
      actorUserId: user.id,
      actorName: profile.full_name || 'Someone',
      metadata: { title: title || mediaType },
      excludeUserIds: [user.id],
      link: '/memories',
    })

    return NextResponse.json({ memory })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save memory' },
      { status: 500 }
    )
  }
}
