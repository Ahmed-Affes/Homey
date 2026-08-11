'use client'

import { useState } from 'react'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { FamilyRosterView } from '@/components/family/FamilyRosterView'

export default function FamilyPage() {
  const supabase = createClient()
  const { currentHousehold, setCurrentHousehold, members, userProfile } = useHouseholdStore()
  const [regenerating, setRegenerating] = useState(false)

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

  const handleRegenerateCode = async () => {
    if (!currentHousehold) return
    const isOwner = userProfile?.role === 'owner' || userProfile?.role === 'admin'
    if (!isOwner) {
      toast.error('Only owners can regenerate the invite code.')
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
          isOwnerOrAdmin={userProfile?.role === 'owner' || userProfile?.role === 'admin'}
          regenerating={regenerating}
          onCopyCode={handleCopyCode}
          onCopyLink={handleCopyLink}
          onRegenerate={handleRegenerateCode}
        />
      </div>
    </PageTransition>
  )
}
