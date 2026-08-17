import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { enrichMemories } from '@/lib/memories/memoryEnrich'
import { applyUserFavorites, setUserFavorite } from '@/lib/memories/memoryFavorites'
import {
  attachSignedUrls,
  canManageMemory,
  deleteMemoryStorage,
  getMemoryAuthContext,
} from '@/lib/memories/memoryServer'
import type { UserRole } from '@/types/database'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, profile, user } = ctx

    const { data: row, error } = await supabase
      .from('memory_entries')
      .select('*')
      .eq('id', id)
      .eq('household_id', profile.household_id)
      .maybeSingle()

    if (error || !row) return NextResponse.json({ error: 'Memory not found' }, { status: 404 })

    const { data: author } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', row.created_by)
      .maybeSingle()

    const [enriched] = await enrichMemories(
      supabase,
      [row],
      new Map([[row.created_by, author?.full_name ?? null]])
    )

    if (!enriched) return NextResponse.json({ error: 'Memory not found' }, { status: 404 })
    const [memory] = await applyUserFavorites(supabase, user.id, [enriched])
    return NextResponse.json({ memory })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load memory' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, user, profile } = ctx

    const { data: existing } = await supabase
      .from('memory_entries')
      .select('*')
      .eq('id', id)
      .eq('household_id', profile.household_id)
      .maybeSingle()

    if (!existing) return NextResponse.json({ error: 'Memory not found' }, { status: 404 })

    const body = await request.json()
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }

    const hasTextFields =
      typeof body.title === 'string' ||
      typeof body.caption === 'string' ||
      typeof body.story === 'string' ||
      typeof body.searchTags === 'string' ||
      Array.isArray(body.searchTags) ||
      !!body.memoryDate ||
      typeof body.locationName === 'string' ||
      body.latitude !== undefined ||
      body.longitude !== undefined
    const hasFavorite = typeof body.is_favorite === 'boolean'

    if (hasTextFields && !canManageMemory(existing, user.id, profile.role as UserRole)) {
      return NextResponse.json({ error: 'You cannot edit this memory' }, { status: 403 })
    }
    if (!hasTextFields && !hasFavorite) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    if (typeof body.title === 'string') updates.title = body.title.trim() || null
    if (typeof body.caption === 'string') updates.caption = body.caption.trim() || null
    if (typeof body.story === 'string') updates.story = body.story.trim() || null
    if (typeof body.searchTags === 'string') {
      updates.search_tags = body.searchTags.split(/[,#]/).map((t: string) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20)
    } else if (Array.isArray(body.searchTags)) {
      updates.search_tags = body.searchTags.map(String).slice(0, 20)
    }
    if (body.memoryDate) {
      const d = new Date(body.memoryDate)
      if (!Number.isNaN(d.getTime())) updates.memory_date = d.toISOString().slice(0, 10)
    }
    if (typeof body.locationName === 'string') {
      updates.location_name = body.locationName.trim() || null
    }
    if (body.latitude === null || body.latitude === '') {
      updates.latitude = null
    } else if (body.latitude !== undefined) {
      const lat = Number(body.latitude)
      if (Number.isFinite(lat)) updates.latitude = lat
    }
    if (body.longitude === null || body.longitude === '') {
      updates.longitude = null
    } else if (body.longitude !== undefined) {
      const lng = Number(body.longitude)
      if (Number.isFinite(lng)) updates.longitude = lng
    }
    if (typeof body.is_favorite === 'boolean') {
      await setUserFavorite(supabase, id, user.id, body.is_favorite)
    }

    if (!hasTextFields && hasFavorite) {
      return NextResponse.json({
        memory: {
          ...existing,
          is_favorite: body.is_favorite,
          search_tags: existing.search_tags ?? [],
        },
      })
    }

    const textUpdates = { ...updates }
    delete textUpdates.is_favorite

    const admin = createAdminClient()
    const { data: row, error } = Object.keys(textUpdates).length > 1
      ? await admin.from('memory_entries').update(textUpdates).eq('id', id).select('*').single()
      : await admin.from('memory_entries').select('*').eq('id', id).single()

    if (error) throw error
    const [withUrls] = await attachSignedUrls(supabase, [row!], new Map([[user.id, profile.full_name]]))
    if (!withUrls) {
      return NextResponse.json({ error: 'Failed to resolve media URL' }, { status: 500 })
    }
    const [memory] = await applyUserFavorites(supabase, user.id, [withUrls])
    return NextResponse.json({ memory: { ...memory, search_tags: row!.search_tags ?? [] } })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update memory' },
      { status: 500 }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, user, profile } = ctx

    const { data: existing } = await supabase
      .from('memory_entries')
      .select('*')
      .eq('id', id)
      .eq('household_id', profile.household_id)
      .maybeSingle()

    if (!existing) return NextResponse.json({ error: 'Memory not found' }, { status: 404 })
    if (!canManageMemory(existing, user.id, profile.role as UserRole)) {
      return NextResponse.json({ error: 'You cannot delete this memory' }, { status: 403 })
    }

    const admin = createAdminClient()
    await admin.from('memory_entries').delete().eq('id', id)
    await deleteMemoryStorage(existing.storage_path)

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete memory' },
      { status: 500 }
    )
  }
}
