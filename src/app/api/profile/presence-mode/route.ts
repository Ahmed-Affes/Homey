import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { PresenceMode } from '@/types/database'

const VALID: PresenceMode[] = ['online', 'away', 'invisible', 'dnd', 'sleeping']

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { mode } = (await request.json()) as { mode?: PresenceMode }
    if (!mode || !VALID.includes(mode)) {
      return NextResponse.json({ error: 'Invalid presence mode' }, { status: 400 })
    }

    const { error } = await supabase
      .from('profiles')
      .update({ presence_mode: mode })
      .eq('user_id', user.id)

    if (error) throw error
    return NextResponse.json({ success: true, mode })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update presence'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
