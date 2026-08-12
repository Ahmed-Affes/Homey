import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/** GET — message ids hidden for the current user in their household */
export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const admin = createAdminClient()
    const { data, error } = await admin.from('message_hides').select('message_id').eq('user_id', user.id)
    if (error) throw error

    return NextResponse.json({ ids: (data ?? []).map((r) => r.message_id) })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load hidden messages' },
      { status: 500 }
    )
  }
}
