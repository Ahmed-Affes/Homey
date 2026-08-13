import type { SupabaseClient } from '@supabase/supabase-js'

const BIRTHDAY_COLOR = '#f43f5e'

/** All-day window for a birthday in a given calendar year (local date parts from YYYY-MM-DD). */
export function birthdayWindowForYear(birthday: string, year: number) {
  const [, month, day] = birthday.split('-').map(Number)
  const start = new Date(year, month - 1, day, 0, 0, 0, 0)
  const end = new Date(year, month - 1, day, 23, 59, 59, 999)
  return { start, end }
}

export function birthdayTitle(fullName: string) {
  const trimmed = fullName.trim() || 'Family member'
  return trimmed.endsWith('s') ? `${trimmed}' Birthday` : `${trimmed}'s Birthday`
}

type AdminClient = SupabaseClient

/** Upsert one birthday calendar event per member (always important). */
export async function syncHouseholdBirthdayEvents(admin: AdminClient, householdId: string) {
  const { data: members, error: membersErr } = await admin
    .from('profiles')
    .select('user_id, full_name, birthday')
    .eq('household_id', householdId)
    .not('birthday', 'is', null)

  if (membersErr) {
    if (membersErr.message.includes('event_kind') || membersErr.message.includes('is_important')) {
      throw new Error(
        membersErr.message + ' Run supabase/migrations/20260813210000_event_important.sql in Supabase SQL Editor.'
      )
    }
    throw membersErr
  }

  const year = new Date().getFullYear()

  for (const member of members ?? []) {
    if (!member.birthday || !member.user_id) continue

    const { start, end } = birthdayWindowForYear(member.birthday, year)
    const title = birthdayTitle(member.full_name || 'Family member')

    const { data: existing } = await admin
      .from('events')
      .select('id')
      .eq('household_id', householdId)
      .eq('event_kind', 'birthday')
      .eq('birthday_user_id', member.user_id)
      .maybeSingle()

    const payload = {
      household_id: householdId,
      title,
      description: null,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      location: null,
      color: BIRTHDAY_COLOR,
      is_important: true,
      event_kind: 'birthday' as const,
      birthday_user_id: member.user_id,
      created_by: member.user_id,
    }

    if (existing?.id) {
      const { error } = await admin.from('events').update(payload).eq('id', existing.id)
      if (error) throw error
    } else {
      const { error } = await admin.from('events').insert(payload)
      if (error) throw error
    }
  }
}
