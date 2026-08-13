import { NextResponse } from 'next/server'
import { getMemoryAuthContext } from '@/lib/memories/memoryServer'
import { saveMemoryFromBuffer } from '@/lib/memories/saveMemory'
import { titleFromFileName } from '@/lib/memories/extractMetadata'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'

const MAX_BATCH = 30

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

      try {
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
          title,
          skipNotification: i < files.length - 1,
        })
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
