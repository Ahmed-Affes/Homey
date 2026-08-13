import { NextResponse } from 'next/server'
import { inferMemoryMediaType, validateMemoryFile } from '@/lib/memories/memoryHelpers'
import { assertAlbumAccess } from '@/lib/memories/albumAccess'
import { enrichMemories } from '@/lib/memories/memoryEnrich'
import { favoriteMemoryIdsForUser, applyUserFavorites } from '@/lib/memories/memoryFavorites'
import { getMemoryAuthContext, attachSignedUrls } from '@/lib/memories/memoryServer'
import { saveMemoryFromBuffer } from '@/lib/memories/saveMemory'
import { titleFromFileName } from '@/lib/memories/extractMetadata'
import type { MemoryMediaType } from '@/types/database'

export async function GET(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, profile, user } = ctx
    const { searchParams } = new URL(request.url)
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '24', 10) || 24, 1), 60)
    const cursor = searchParams.get('cursor')
    const year = searchParams.get('year')
    const onThisDay = searchParams.get('onThisDay') === 'true'
    const mediaType = searchParams.get('mediaType')
    const favoritesOnly = searchParams.get('favorites') === 'true'
    const favoritedBy = searchParams.get('favoritedBy')?.trim() || null
    const search = searchParams.get('search')?.trim()
    const albumId = searchParams.get('albumId')
    const albumPassword = searchParams.get('albumPassword')
    const taggedUserId = searchParams.get('taggedUserId')
    const hasLocation = searchParams.get('hasLocation') === 'true'
    const hasComments = searchParams.get('hasComments') === 'true'
    const sort = searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest'

    let query = supabase
      .from('memory_entries')
      .select('*')
      .eq('household_id', profile.household_id)
      .order('memory_date', { ascending: sort === 'oldest' })
      .order('created_at', { ascending: sort === 'oldest' })
      .limit(limit + 1)

    if (cursor) {
      query = sort === 'oldest'
        ? query.gt('memory_date', cursor)
        : query.lt('memory_date', cursor)
    }
    if (year) {
      const y = parseInt(year, 10)
      if (!Number.isNaN(y)) {
        query = query.gte('memory_date', `${y}-01-01`).lte('memory_date', `${y}-12-31`)
      }
    }
    if (mediaType === 'photo' || mediaType === 'video' || mediaType === 'audio') {
      query = query.eq('media_type', mediaType)
    }
    if (favoritesOnly || favoritedBy) {
      let targetUserId = user.id
      if (favoritedBy) {
        const { data: member } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('household_id', profile.household_id)
          .eq('user_id', favoritedBy)
          .maybeSingle()
        if (!member) {
          return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
        }
        targetUserId = favoritedBy
      }
      const favIds = [...(await favoriteMemoryIdsForUser(supabase, targetUserId))]
      if (favIds.length === 0) {
        return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
      }
      query = query.in('id', favIds)
    }
    if (hasLocation) query = query.not('latitude', 'is', null).not('longitude', 'is', null)
    if (hasComments) {
      const { data: commented } = await supabase.from('memory_comments').select('memory_id')
      const ids = [...new Set((commented ?? []).map((c) => c.memory_id))]
      if (ids.length === 0) {
        return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
      }
      query = query.in('id', ids)
    }
    if (search) {
      const q = `%${search.replace(/[%_\\]/g, '\\$&')}%`
      const tag = search.replace(/^#/, '').toLowerCase()
      if (tag.length >= 2 && !search.includes(' ')) {
        query = query.or(`title.ilike.${q},caption.ilike.${q},story.ilike.${q},search_tags.cs.{${tag}}`)
      } else {
        query = query.or(`title.ilike.${q},caption.ilike.${q},story.ilike.${q}`)
      }
    }
    if (taggedUserId) {
      const { data: tagged } = await supabase
        .from('memory_person_tags')
        .select('memory_id')
        .eq('user_id', taggedUserId)
      const ids = (tagged ?? []).map((t) => t.memory_id)
      if (ids.length === 0) {
        return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
      }
      query = query.in('id', ids)
    }
    if (albumId) {
      const access = await assertAlbumAccess(supabase, albumId, user.id, profile.role, albumPassword)
      if (!access.ok) {
        return NextResponse.json(
          { error: access.error, locked: access.locked, forbidden: access.forbidden },
          { status: access.locked ? 403 : 403 }
        )
      }

      const { data: albumItems } = await supabase
        .from('memory_album_items')
        .select('memory_id')
        .eq('album_id', albumId)
      const ids = (albumItems ?? []).map((i) => i.memory_id)
      if (ids.length === 0) {
        return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
      }
      query = query.in('id', ids)
    }

    let countQuery = supabase
      .from('memory_entries')
      .select('*', { count: 'exact', head: true })
      .eq('household_id', profile.household_id)
    if (year) {
      const y = parseInt(year, 10)
      if (!Number.isNaN(y)) {
        countQuery = countQuery.gte('memory_date', `${y}-01-01`).lte('memory_date', `${y}-12-31`)
      }
    }
    if (mediaType === 'photo' || mediaType === 'video' || mediaType === 'audio') {
      countQuery = countQuery.eq('media_type', mediaType)
    }
    if (favoritesOnly || favoritedBy) {
      let targetUserId = user.id
      if (favoritedBy) {
        const { data: member } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('household_id', profile.household_id)
          .eq('user_id', favoritedBy)
          .maybeSingle()
        if (!member) {
          return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
        }
        targetUserId = favoritedBy
      }
      const favIds = [...(await favoriteMemoryIdsForUser(supabase, targetUserId))]
      if (favIds.length === 0) {
        return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
      }
      countQuery = countQuery.in('id', favIds)
    }
    if (hasLocation) countQuery = countQuery.not('latitude', 'is', null).not('longitude', 'is', null)
    if (hasComments) {
      const { data: commented } = await supabase.from('memory_comments').select('memory_id')
      const ids = [...new Set((commented ?? []).map((c) => c.memory_id))]
      if (ids.length === 0) {
        return NextResponse.json({ memories: [], hasMore: false, nextCursor: null, total: 0 })
      }
      countQuery = countQuery.in('id', ids)
    }
    if (search) {
      const q = `%${search.replace(/[%_\\]/g, '\\$&')}%`
      countQuery = countQuery.or(`title.ilike.${q},caption.ilike.${q},story.ilike.${q}`)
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
      const memories = await applyUserFavorites(
        supabase,
        user.id,
        await attachSignedUrls(supabase, entries, authorMap)
      )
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
    const enriched = await enrichMemories(supabase, entries, authorMap)
    const memories = await applyUserFavorites(supabase, user.id, enriched)

    const { count: totalCount } = await countQuery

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
    const locationName = String(form.get('locationName') || '').trim()
    const tagsRaw = String(form.get('tags') || '').trim()
    const requestedType = String(form.get('mediaType') || '') as MemoryMediaType

    if (!(file instanceof File) || !file.size) {
      return NextResponse.json({ error: 'A media file is required' }, { status: 400 })
    }
    const inferred = inferMemoryMediaType(file.type, file.name)
    const mediaType = inferred ?? (['photo', 'video', 'audio'].includes(requestedType) ? requestedType : null)
    if (!mediaType) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 })
    }

    const validationError = validateMemoryFile(file, mediaType)
    if (validationError) return NextResponse.json({ error: validationError }, { status: 400 })

    const buffer = Buffer.from(await file.arrayBuffer())
    const memory = await saveMemoryFromBuffer({
      supabase,
      userId: user.id,
      householdId: profile.household_id,
      authorName: profile.full_name,
      buffer,
      fileName: file.name,
      mimeType: file.type,
      memoryDate: memoryDate || null,
      title: title || titleFromFileName(file.name),
      caption,
      locationName: locationName || null,
      searchTags: tagsRaw ? tagsRaw.split(/[,#]/).map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20) : undefined,
      mediaType,
    })

    if (!memory) {
      return NextResponse.json({ error: 'Memory saved but could not be loaded' }, { status: 500 })
    }

    return NextResponse.json({ memory })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save memory' },
      { status: 500 }
    )
  }
}
