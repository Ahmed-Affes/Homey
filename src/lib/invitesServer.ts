import type { SupabaseClient } from '@supabase/supabase-js'
import type { ResolvedInvite } from './invites'
import { resolveInviteJoinRole } from './invites'

export async function resolveInviteByCode(
  admin: SupabaseClient,
  code: string
): Promise<ResolvedInvite | null> {
  const cleanCode = decodeURIComponent(code).trim()
  if (!cleanCode) return null

  const { data: tokenRow } = await admin
    .from('household_invite_tokens')
    .select('household_id, role, token')
    .eq('token', cleanCode)
    .maybeSingle()

  if (tokenRow) {
    const { data: household } = await admin
      .from('households')
      .select('id, name, invite_code, owner_id')
      .eq('id', tokenRow.household_id)
      .maybeSingle()

    if (!household) return null

    return {
      household,
      inviteRole: resolveInviteJoinRole(tokenRow.role),
      isLegacyCode: false,
    }
  }

  const { data: household } = await admin
    .from('households')
    .select('id, name, invite_code, owner_id')
    .ilike('invite_code', cleanCode)
    .maybeSingle()

  if (!household) return null

  return {
    household,
    inviteRole: 'member',
    isLegacyCode: true,
  }
}
