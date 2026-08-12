import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isOwnerOrAdmin } from '@/lib/roles'

/** DELETE — hide for me, or soft-delete for everyone */
export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url)
    const messageId = url.searchParams.get('id')
    const scope = url.searchParams.get('scope') === 'me' ? 'me' : 'everyone'
    if (!messageId) {
      return NextResponse.json({ error: 'Message id is required' }, { status: 400 })
    }

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const admin = createAdminClient()

    const { data: message, error: fetchErr } = await admin
      .from('messages')
      .select('id, sender_id, deleted_at, conversation_id, conversations(type, household_id)')
      .eq('id', messageId)
      .maybeSingle()

    if (fetchErr || !message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 })
    }

    const convRaw = message.conversations as { type: string; household_id: string } | { type: string; household_id: string }[] | null
    const conv = Array.isArray(convRaw) ? convRaw[0] : convRaw
    if (!conv?.household_id) {
      return NextResponse.json({ error: 'Invalid conversation' }, { status: 400 })
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id || profile.household_id !== conv.household_id) {
      return NextResponse.json({ error: 'Not allowed' }, { status: 403 })
    }

    if (scope === 'me') {
      if (message.deleted_at) {
        return NextResponse.json({ success: true, scope: 'me' })
      }
      const { error: hideErr } = await admin.from('message_hides').upsert(
        { user_id: user.id, message_id: messageId },
        { onConflict: 'user_id,message_id' }
      )
      if (hideErr) throw hideErr
      return NextResponse.json({ success: true, scope: 'me' })
    }

    if (message.deleted_at) {
      return NextResponse.json({ success: true, alreadyDeleted: true, scope: 'everyone' })
    }

    const isSender = message.sender_id === user.id
    const canModerateGroup = conv.type === 'group' && isOwnerOrAdmin(profile.role)

    if (!isSender && !canModerateGroup) {
      return NextResponse.json({ error: 'You cannot delete this message for everyone' }, { status: 403 })
    }

    const { error: updateErr } = await admin
      .from('messages')
      .update({
        deleted_at: new Date().toISOString(),
        content: null,
        file_url: null,
      })
      .eq('id', messageId)

    if (updateErr) throw updateErr

    return NextResponse.json({ success: true, scope: 'everyone' })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete message' },
      { status: 500 }
    )
  }
}
