import type { UserRole } from '@/types/database'

/** Human-readable labels — `owner` is a parent (household lead) in the database only */
export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Parent',
  admin: 'Parent',
  member: 'Adult',
  child: 'Child / Teen',
  guest: 'Guest',
}

/** Short description of what each role can do */
export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Household lead — created the home. Full control over invites, members, and settings.',
  admin: 'Parent — can manage chores, members, lists, and household settings.',
  member: 'Adult family member. Calendar, tasks, chat, and lists.',
  child: 'Child or teen in the family.',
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

/** Parent roles (household lead + other parents) */
export function isParent(role: UserRole | string | null | undefined): boolean {
  return role === 'owner' || role === 'admin'
}

/** @deprecated use isParent — kept for existing call sites */
export function isOwnerOrAdmin(role: UserRole | string | null | undefined): boolean {
  return isParent(role)
}

/** Household lead parent (created the household) — internal role `owner` */
export function isLeadParent(role: UserRole | string | null | undefined): boolean {
  return role === 'owner'
}

/** @deprecated use isLeadParent */
export function isOwner(role: UserRole | string | null | undefined): boolean {
  return isLeadParent(role)
}

export function canManageHousehold(role: UserRole | string | null | undefined): boolean {
  return isParent(role)
}

/** Only the household lead parent can regenerate invite codes */
export function canRegenerateInvite(role: UserRole | string | null | undefined): boolean {
  return role === 'owner'
}

export function canRemoveMembers(role: UserRole | string | null | undefined): boolean {
  return isParent(role)
}

export function canRemoveTargetMember(
  actorRole: UserRole | string | null | undefined,
  targetRole: UserRole | string | null | undefined
): boolean {
  if (!canRemoveMembers(actorRole)) return false
  if (targetRole === 'owner') return false
  if (targetRole === 'admin' && actorRole !== 'owner') return false
  return true
}

export function canDeleteOthersContent(role: UserRole | string | null | undefined): boolean {
  return isParent(role)
}

export type SignupRole = 'admin' | 'member' | 'child'

export const SIGNUP_ROLE_OPTIONS: {
  value: SignupRole
  label: string
  hint: string
}[] = [
  {
    value: 'admin',
    label: 'Parent',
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

export function resolveJoinRole(profileRole: UserRole | string | null | undefined): UserRole {
  if (profileRole === 'child') return 'child'
  if (profileRole === 'admin') return 'admin'
  return 'member'
}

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
  return isParent(actorRole)
}
