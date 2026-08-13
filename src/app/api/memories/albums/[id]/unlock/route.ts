import { NextResponse } from 'next/server'
import { verifyAlbumPassword } from '@/lib/memories/albumAuth'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

type RouteContext = { params: Promise<{ id: string }> }

export async function POST(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const body = await request.json()
    const password = String(body.password || '')

    const { data: album } = await ctx.supabase
      .from('memory_albums')
      .select('id, visibility, password_hash, created_by')
      .eq('id', id)
      .eq('household_id', ctx.profile.household_id)
      .maybeSingle()

    if (!album) return NextResponse.json({ error: 'Album not found' }, { status: 404 })

    if (album.visibility !== 'password') {
      return NextResponse.json({ ok: true })
    }

    const isManager =
      album.created_by === ctx.user.id ||
      ctx.profile.role === 'owner' ||
      ctx.profile.role === 'admin'

    if (isManager || verifyAlbumPassword(album.id, password, album.password_hash)) {
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Incorrect password' }, { status: 403 })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unlock failed' },
      { status: 500 }
    )
  }
}
