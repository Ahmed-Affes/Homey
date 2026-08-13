'use client'

import { useState } from 'react'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { isOwner, canRemoveMembers, canPromoteChildToAdult, canManageHousehold } from '@/lib/roles'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { FamilyRosterView } from '@/components/family/FamilyRosterView'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { InviteRole } from '@/lib/invites'

export default function FamilyPage() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, setCurrentHousehold, members, userProfile, setMembers } = useHouseholdStore()
  const [regenerating, setRegenerating] = useState(false)
  const [kickingId, setKickingId] = useState<string | null>(null)
  const [promotingId, setPromotingId] = useState<string | null>(null)
  const [copyingRole, setCopyingRole] = useState<InviteRole | null>(null)

  const handleCopyCode = async () => {
    if (!currentHousehold?.invite_code) return
    const ok = await copyToClipboard(currentHousehold.invite_code)
    if (ok) toast.success(t('family.inviteCopied'))
    else toast.info(t('family.inviteCode', { code: currentHousehold.invite_code }))
  }

  const handleCopyRoleLink = async (role: InviteRole) => {
    if (!canManageHousehold(userProfile?.role)) {
      toast.error(t('family.onlyParentsInvite'))
      return
    }
    setCopyingRole(role)
    try {
      const res = await fetch('/api/household/invite-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to create invite link')
      const link = `${window.location.origin}/invite/${json.token}`
      const ok = await copyToClipboard(link)
      if (ok) toast.success(t('family.roleLinkCopied'))
      else toast.info(link)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('family.failedRoleLink'))
    } finally {
      setCopyingRole(null)
    }
  }

  const actorRole = userProfile?.role
  const canKickMembers = canRemoveMembers(actorRole)
  const canPromoteChildren = canPromoteChildToAdult(actorRole)

  const handleRegenerateCode = async () => {
    if (!currentHousehold) return
    if (!isOwner(actorRole)) {
      toast.error(t('family.onlyLeadParentRegenerate'))
      return
    }
    setRegenerating(true)
    try {
      const newCode = Math.random().toString(36).substring(2, 10)
      const { error } = await supabase.from('households').update({ invite_code: newCode }).eq('id', currentHousehold.id)
      if (error) throw error
      setCurrentHousehold({ ...currentHousehold, invite_code: newCode })
      toast.success(t('family.codeRegenerated'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('family.failedRegenerate'))
    } finally {
      setRegenerating(false)
    }
  }

  const handleKickMember = async (userId: string, name: string) => {
    if (!confirm(t('family.removeConfirm', { name }))) return
    setKickingId(userId)
    try {
      const res = await fetch('/api/household/kick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to remove member')
      if (json.members) setMembers(json.members)
      toast.success(t('family.memberRemoved', { name }))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('family.failedRemove'))
    } finally {
      setKickingId(null)
    }
  }

  const handlePromoteToAdult = async (userId: string, name: string) => {
    if (!confirm(t('family.upgradeConfirm', { name }))) return
    setPromotingId(userId)
    try {
      const res = await fetch('/api/profile/upgrade-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'promote', userId }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to upgrade member')
      if (json.members) setMembers(json.members)
      toast.success(json.message || t('family.memberUpgraded', { name }))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('family.failedUpgrade'))
    } finally {
      setPromotingId(null)
    }
  }

  const inviteUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/invite/${currentHousehold?.invite_code || ''}`
    : `/invite/${currentHousehold?.invite_code || ''}`

  return (
    <PageTransition>
      <div className="space-y-6 max-w-6xl mx-auto">
        <PageHeader
          badge={t('family.badge')}
          title={t('family.title')}
          description={t('family.description')}
        />
        <FamilyRosterView
          members={members}
          inviteCode={currentHousehold?.invite_code}
          inviteUrl={inviteUrl}
          canRemoveMembers={canKickMembers}
          canPromoteChildren={canPromoteChildren}
          isOwner={isOwner(actorRole)}
          currentUserId={userProfile?.user_id}
          actorRole={actorRole}
          kickingId={kickingId}
          promotingId={promotingId}
          onKickMember={canKickMembers ? handleKickMember : undefined}
          onPromoteToAdult={canPromoteChildren ? handlePromoteToAdult : undefined}
          regenerating={regenerating}
          onCopyCode={handleCopyCode}
          onCopyRoleLink={handleCopyRoleLink}
          copyingRole={copyingRole}
          onRegenerate={handleRegenerateCode}
        />
      </div>
    </PageTransition>
  )
}
