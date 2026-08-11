'use client'

import { useState } from 'react'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { isOwner, canRemoveMembers, canPromoteChildToAdult } from '@/lib/roles'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { FamilyRosterView } from '@/components/family/FamilyRosterView'

export default function FamilyPage() {
  const supabase = createClient()
  const { currentHousehold, setCurrentHousehold, members, userProfile, setMembers } = useHouseholdStore()
  const [regenerating, setRegenerating] = useState(false)
  const [kickingId, setKickingId] = useState<string | null>(null)
  const [promotingId, setPromotingId] = useState<string | null>(null)

  const handleCopyCode = async () => {
    if (!currentHousehold?.invite_code) return
    const ok = await copyToClipboard(currentHousehold.invite_code)
    if (ok) toast.success('Invite code copied!')
    else toast.info(`Invite Code: ${currentHousehold.invite_code}`)
  }

  const handleCopyLink = async () => {
    if (!currentHousehold?.invite_code) return
    const link = `${window.location.origin}/invite/${currentHousehold.invite_code}`
    const ok = await copyToClipboard(link)
    if (ok) toast.success('Invite link copied!')
    else toast.info(`Invite Link: ${link}`)
  }

  const actorRole = userProfile?.role
  const canKickMembers = canRemoveMembers(actorRole)
  const canPromoteChildren = canPromoteChildToAdult(actorRole)

  const handleRegenerateCode = async () => {
    if (!currentHousehold) return
    if (!isOwner(actorRole)) {
      toast.error('Only the household owner can regenerate the invite code.')
      return
    }
    setRegenerating(true)
    try {
      const newCode = Math.random().toString(36).substring(2, 10)
      const { error } = await supabase.from('households').update({ invite_code: newCode }).eq('id', currentHousehold.id)
      if (error) throw error
      setCurrentHousehold({ ...currentHousehold, invite_code: newCode })
      toast.success('New invite code generated!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to regenerate code')
    } finally {
      setRegenerating(false)
    }
  }

  const handleKickMember = async (userId: string, name: string) => {
    if (!confirm(`Remove ${name} from the household?`)) return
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
      toast.success(`${name} was removed from the household.`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove member')
    } finally {
      setKickingId(null)
    }
  }

  const handlePromoteToAdult = async (userId: string, name: string) => {
    if (!confirm(`Upgrade ${name} from Child/Teen to Adult?`)) return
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
      toast.success(json.message || `${name} is now an adult member.`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to upgrade member')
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
          badge="Roster"
          title="Family Members"
          description="Your household roster — invite new members and view profiles."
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
          onCopyLink={handleCopyLink}
          onRegenerate={handleRegenerateCode}
        />
      </div>
    </PageTransition>
  )
}
