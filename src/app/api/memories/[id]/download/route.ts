import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { MEMORY_BUCKET } from '@/lib/memories/memoryHelpers'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'

type RouteContext = { params: Promise<{ id: string }> }

const SIGNED_URL_TTL = 300

function buildFilename(memory: { title: string | null; memory_date: string; storage_path: string }) {
  const ext = memory.storage_path.split('.').pop() || 'bin'
  const baseName = (memory.title || `memory-${memory.memory_date}`).replace(/[^\w\s.-]/g, '').trim() || 'memory'
  return `${baseName}.${ext}`
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const ctx = await getMemoryAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { id } = await context.params
    const { supabase, profile } = ctx
    const direct = new URL(request.url).searchParams.get('direct') === '1'

    const { data: memory, error } = await supabase
      .from('memory_entries')
      .select('id, storage_path, title, memory_date, media_type')
      .eq('id', id)
      .eq('household_id', profile.household_id)
      .maybeSingle()

    if (error || !memory) {
      return NextResponse.json({ error: 'Memory not found' }, { status: 404 })
    }

    const filename = buildFilename(memory)

    if (direct) {
      const { data, error: signErr } = await supabase.storage
        .from(MEMORY_BUCKET)
        .createSignedUrl(memory.storage_path, SIGNED_URL_TTL, { download: filename })

      if (signErr || !data?.signedUrl) {
        return NextResponse.json({ error: 'Could not prepare download' }, { status: 500 })
      }

      return NextResponse.json({ url: data.signedUrl, filename })
    }

    const admin = createAdminClient()
    const { data: file, error: downloadErr } = await admin.storage
      .from(MEMORY_BUCKET)
      .download(memory.storage_path)

    if (downloadErr || !file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    const ext = memory.storage_path.split('.').pop() || 'bin'
    const contentTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      mp4: 'video/mp4',
      webm: 'video/webm',
      mov: 'video/quicktime',
      m4a: 'audio/mp4',
      mp3: 'audio/mpeg',
    }

    return new NextResponse(file, {
      headers: {
        'Content-Type': contentTypes[ext.toLowerCase()] || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-cache',
      },
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Download failed' },
      { status: 500 }
    )
  }
}
