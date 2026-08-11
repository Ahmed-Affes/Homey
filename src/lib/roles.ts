import type { UserRole } from '@/types/database'

/** Human-readable labels for household roles */
export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  admin: 'Parent / Admin',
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
  if (!role) return 'Adult'
  return ROLE_LABELS[role as UserRole] ?? role
}

/** i18n-aware role label — pass `t` from useTranslation */
export function getRoleLabelI18n(
  role: UserRole | string | null | undefined,
  t: (key: string) => string
): string {
  const r = (role || 'member') as UserRole
  const key = `roles.${r}` as const
  const translated = t(key)
  return translated === key ? getRoleLabel(role) : translated
}

export function isOwnerOrAdmin(role: UserRole | string | null | undefined): boolean {
  return role === 'owner' || role === 'admin'
}

export function isOwner(role: UserRole | string | null | undefined): boolean {
  return role === 'owner'
}

/** Parent/admin or owner — manage household name, etc. */
export function canManageHousehold(role: UserRole | string | null | undefined): boolean {
  return isOwnerOrAdmin(role)
}

/** Only the household creator */
export function canRegenerateInvite(role: UserRole | string | null | undefined): boolean {
  return role === 'owner'
}

/** Owner or parent/admin may remove other members */
export function canRemoveMembers(role: UserRole | string | null | undefined): boolean {
  return isOwnerOrAdmin(role)
}

/** Whether actor may remove a specific member */
export function canRemoveTargetMember(
  actorRole: UserRole | string | null | undefined,
  targetRole: UserRole | string | null | undefined
): boolean {
  if (!canRemoveMembers(actorRole)) return false
  if (targetRole === 'owner') return false
  if (targetRole === 'admin' && actorRole !== 'owner') return false
  return true
}

/** Owner/admin can delete tasks & events created by others */
export function canDeleteOthersContent(role: UserRole | string | null | undefined): boolean {
  return isOwnerOrAdmin(role)
}

/** Roles selectable at signup (owner is assigned when you create a household) */
export type SignupRole = 'admin' | 'member' | 'child'

export const SIGNUP_ROLE_OPTIONS: {
  value: SignupRole
  label: string
  hint: string
}[] = [
  {
    value: 'admin',
    label: 'Parent / Admin',
    hint: 'Manage chores, members, and household settings',
  },
  {
    value: 'member',
    label: 'Adult',
    hint: 'Regular adult family member',
  },
  {
    value: 'child',
    label: 'Child / Teen',
    hint: 'Kid or teen in the family',
  },
]

const SIGNUP_ROLES: SignupRole[] = ['admin', 'member', 'child']

export function isSignupRole(value: string | null | undefined): value is SignupRole {
  return !!value && SIGNUP_ROLES.includes(value as SignupRole)
}

/** Map profile role → household member role when joining via invite */
export function resolveJoinRole(profileRole: UserRole | string | null | undefined): UserRole {
  if (profileRole === 'child') return 'child'
  if (profileRole === 'admin') return 'admin'
  return 'member'
}

/** Role after leaving a household (preserve parent/child, downgrade owner) */
export function resolveRoleAfterLeave(membershipRole: UserRole | string | null | undefined): UserRole {
  if (membershipRole === 'owner') return 'member'
  if (membershipRole === 'child') return 'child'
  if (membershipRole === 'admin') return 'admin'
  return 'member'
}

export function getSignupRoleLabel(role: SignupRole): string {
  return SIGNUP_ROLE_OPTIONS.find((o) => o.value === role)?.label ?? getRoleLabel(role)
}

export function getSignupRoleHint(role: SignupRole): string {
  return SIGNUP_ROLE_OPTIONS.find((o) => o.value === role)?.hint ?? ''
}

export function needsRoleSetup(
  profile: { role_setup_complete?: boolean } | null | undefined,
  metadata?: { role_setup_complete?: boolean; role?: string } | null
): boolean {
  if (profile?.role_setup_complete === true) return false
  if (metadata?.role_setup_complete === true && isSignupRole(metadata?.role)) return false
  return true
}

export function canSelfUpgradeToAdult(role: UserRole | string | null | undefined): boolean {
  return role === 'child'
}

export function canPromoteChildToAdult(actorRole: UserRole | string | null | undefined): boolean {
  return isOwnerOrAdmin(actorRole)
}
