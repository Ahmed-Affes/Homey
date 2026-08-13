import type { UserRole } from '@/types/database'
import type { SignupRole } from '@/lib/roles'

export type InviteRole = SignupRole

export const INVITE_ROLE_OPTIONS: { value: InviteRole; label: string }[] = [
  { value: 'admin', label: 'Parent' },
  { value: 'member', label: 'Adult' },
  { value: 'child', label: 'Child / Teen' },
]

export function isInviteRole(value: string | null | undefined): value is InviteRole {
  return value === 'admin' || value === 'member' || value === 'child'
}

/** Role enforced when joining via invite — never owner */
export function resolveInviteJoinRole(role: string | null | undefined): InviteRole {
  if (role === 'child') return 'child'
  if (role === 'admin') return 'admin'
  return 'member'
}

export function inviteRoleToUserRole(role: InviteRole): UserRole {
  return role
}

export function generateInviteToken(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export interface ResolvedInvite {
  household: { id: string; name: string; invite_code: string; owner_id: string | null }
  inviteRole: InviteRole
  isLegacyCode: boolean
}

export function parseInviteRedirect(path: string | null | undefined): string | null {
  if (!path) return null
  const match = path.match(/^\/invite\/([^/?#]+)/)
  return match ? decodeURIComponent(match[1]).trim() : null
}
