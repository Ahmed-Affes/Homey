import type { Profile } from '@/types/database'

/** Stable household roster order — prevents UI shuffle when profiles refresh. */
export function sortHouseholdMembers(members: Profile[]): Profile[] {
  return [...members].sort((a, b) => {
    const nameCmp = (a.full_name ?? '').localeCompare(b.full_name ?? '', undefined, {
      sensitivity: 'base',
      numeric: true,
    })
    if (nameCmp !== 0) return nameCmp
    return a.user_id.localeCompare(b.user_id)
  })
}
