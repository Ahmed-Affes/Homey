import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashSharePassword } from '@/lib/memories/albumAuth'
import { attachSignedUrls } from '@/lib/memories/memoryServer'
import { MEMORY_BUCKET } from '@/lib/memories/memoryHelpers'

type RouteContext = { params: Promise<{ token: string }> }

export async function GET(request: Request, context: RouteContext) {
  try {
    const { token } = await context.params
    const { searchParams } = new URL(request.url)
    const password = searchParams.get('password')

    const admin = createAdminClient()
    const { data: link, error } = await admin
      .from('memory_share_links')
      .select('*')
      .eq('token', token)
      .maybeSingle()

    if (error || !link) {
      return NextResponse.json({ error: 'Share link not found' }, { status: 404 })
    }

    if (link.expires_at && new Date(link.expires_at) < new Date()) {
      return NextResponse.json({ error: 'Share link expired' }, { status: 410 })
    }

    if (link.password_hash) {
      if (!password || hashSharePassword(token, password) !== link.password_hash) {
        return NextResponse.json({ error: 'Password required', locked: true }, { status: 403 })
      }
    }

    if (!link.memory_id) {
      return NextResponse.json({ error: 'Album shares are not supported yet' }, { status: 400 })
    }

    const { data: memory, error: memErr } = await admin
      .from('memory_entries')
      .select('*')
      .eq('id', link.memory_id)
      .maybeSingle()

    if (memErr || !memory) {
      return NextResponse.json({ error: 'Memory not found' }, { status: 404 })
    }

    await admin
      .from('memory_share_links')
      .update({ view_count: (link.view_count ?? 0) + 1 })
      .eq('id', link.id)

    const anon = createAdminClient()
    const { data: signed } = await anon.storage
      .from(MEMORY_BUCKET)
      .createSignedUrl(memory.storage_path, 3600)

    const [enriched] = await attachSignedUrls(admin, [memory], new Map())

    return NextResponse.json({
      memory: {
        ...enriched,
        media_url: signed?.signedUrl ?? enriched.media_url,
        title: memory.title,
        caption: memory.caption,
        story: memory.story,
        memory_date: memory.memory_date,
        media_type: memory.media_type,
      },
      expires_at: link.expires_at,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load shared memory' },
      { status: 500 }
    )
  }
}
