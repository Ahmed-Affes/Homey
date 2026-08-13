import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashSharePassword } from '@/lib/memories/albumAuth'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

export async function POST(request: Request) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = await request.json()
    const memoryId = body.memoryId as string | undefined
    const albumId = body.albumId as string | undefined
    if (!memoryId && !albumId) {
      return NextResponse.json({ error: 'memoryId or albumId required' }, { status: 400 })
    }

    const admin = createAdminClient()
    const expiresAt = body.expiresInDays
      ? new Date(Date.now() + Number(body.expiresInDays) * 86400000).toISOString()
      : null

    const { data: link, error } = await admin
      .from('memory_share_links')
      .insert({
        household_id: ctx.profile.household_id,
        created_by: ctx.user.id,
        memory_id: memoryId || null,
        album_id: albumId || null,
        expires_at: expiresAt,
        password_hash: body.password
          ? hashSharePassword('pending', String(body.password))
          : null,
      })
      .select('*')
      .single()

    if (error) throw error

    if (body.password && link) {
      await admin
        .from('memory_share_links')
        .update({ password_hash: hashSharePassword(link.token, String(body.password)) })
        .eq('id', link.id)
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.headers.get('origin') || ''
    return NextResponse.json({
      link: `${baseUrl}/share/memory/${link!.token}`,
      token: link!.token,
      expires_at: link!.expires_at,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create share link' },
      { status: 500 }
    )
  }
}
