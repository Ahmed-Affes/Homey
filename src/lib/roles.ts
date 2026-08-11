import type { UserRole } from '@/types/database'

/** Human-readable labels for household roles */
export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  admin: 'Parent',
  member: 'Adult',
  child: 'Child / Teen',
  guest: 'Guest',
}

/** Short description of what each role can do */
export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Created the household. Full control — invite codes, member management, and settings.',
  admin: 'Parent or guardian. Can manage members, tasks, and household settings.',
  member: 'Adult family member. Can use calendar, tasks, chat, and lists.',
  child: 'Child or teen. Same access as adults; shown separately on the family roster.',
  guest: 'Limited visitor access to the household.',
}

export function getRoleLabel(role: UserRole | string | null | undefined): string {
  if (!role) return 'Member'
  return ROLE_LABELS[role as UserRole] ?? role
}

export function isOwnerOrAdmin(role: UserRole | string | null | undefined): boolean {
  return role === 'owner' || role === 'admin'
}

/** Roles a user may pick at signup — not permissions, just family context */
export type SignupProfileType = 'member' | 'child'

export const SIGNUP_PROFILE_OPTIONS: { value: SignupProfileType; label: string; hint: string }[] = [
  { value: 'member', label: 'Adult', hint: 'Parent, guardian, or adult family member' },
  { value: 'child', label: 'Child / Teen', hint: 'Kid or teen in the household' },
]
