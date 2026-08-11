import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/** POST — find or create a private DM conversation with another household member */
export async function POST(request: Request) {
  try {
    const { targetUserId } = await request.json()
    if (!targetUserId) {
      return NextResponse.json({ error: 'targetUserId is required' }, { status: 400 })
    }

    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    if (targetUserId === user.id) {
      return NextResponse.json({ error: 'Cannot message yourself.' }, { status: 400 })
    }

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('household_id, full_name')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) {
      return NextResponse.json({ error: 'You must be in a household to send messages.' }, { status: 400 })
    }

    const { data: targetProfile } = await admin
      .from('profiles')
      .select('user_id, full_name, household_id')
      .eq('user_id', targetUserId)
      .maybeSingle()

    if (!targetProfile || targetProfile.household_id !== profile.household_id) {
      return NextResponse.json({ error: 'That member is not in your household.' }, { status: 400 })
    }

    const householdId = profile.household_id

    const { data: privateConvs } = await admin
      .from('conversations')
      .select('id')
      .eq('household_id', householdId)
      .eq('type', 'private')

    let conversationId: string | null = null

    if (privateConvs && privateConvs.length > 0) {
      const convIds = privateConvs.map((c) => c.id)
      const { data: parts } = await admin
        .from('conversation_members')
        .select('conversation_id, user_id')
        .in('conversation_id', convIds)

      if (parts) {
        for (const cId of convIds) {
          const userIds = parts.filter((p) => p.conversation_id === cId).map((p) => p.user_id)
          if (userIds.includes(user.id) && userIds.includes(targetUserId)) {
            conversationId = cId
            break
          }
        }
      }
    }

    if (!conversationId) {
      const { data: newConv, error: convErr } = await admin
        .from('conversations')
        .insert({
          household_id: householdId,
          name: `DM: ${profile.full_name} & ${targetProfile.full_name}`,
          type: 'private',
        })
        .select('id')
        .single()

      if (convErr || !newConv) {
        return NextResponse.json({ error: convErr?.message || 'Failed to create conversation' }, { status: 500 })
      }

      conversationId = newConv.id

      const { error: memberErr } = await admin.from('conversation_members').upsert([
        { conversation_id: conversationId, user_id: user.id },
        { conversation_id: conversationId, user_id: targetUserId },
      ], { onConflict: 'conversation_id,user_id' })

      if (memberErr) {
        return NextResponse.json({ error: memberErr.message }, { status: 500 })
      }
    }

    return NextResponse.json({ conversationId })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to open DM' }, { status: 500 })
  }
}
