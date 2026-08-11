'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { toast } from 'sonner'
import {
  Users,
  Key,
  Crown,
  Sparkles,
  Share2,
  RefreshCw,
  Loader2,
} from 'lucide-react'

export default function FamilyPage() {
  const supabase = createClient()
  const { currentHousehold, setCurrentHousehold, members, userProfile } = useHouseholdStore()
  const [copyingCode, setCopyingCode] = useState(false)
  const [copyingLink, setCopyingLink] = useState(false)
  const [regenerating, setRegenerating] = useState(false)

  const handleCopyCode = async () => {
    if (!currentHousehold?.invite_code) return
    setCopyingCode(true)
    const ok = await copyToClipboard(currentHousehold.invite_code)
    if (ok) toast.success('Invite code copied to clipboard!')
    else toast.info(`Invite Code: ${currentHousehold.invite_code}`)
    setCopyingCode(false)
  }

  const handleCopyLink = async () => {
    if (!currentHousehold?.invite_code) return
    setCopyingLink(true)
    const link = `${window.location.origin}/invite/${currentHousehold.invite_code}`
    const ok = await copyToClipboard(link)
    if (ok) toast.success('Invite link copied to clipboard!')
    else toast.info(`Invite Link: ${link}`)
    setCopyingLink(false)
  }

  const handleRegenerateCode = async () => {
    if (!currentHousehold) return
    const isOwner = userProfile?.role === 'owner' || userProfile?.role === 'admin'
    if (!isOwner) {
      toast.error('Only household owners can regenerate the invite code.')
      return
    }

    setRegenerating(true)
    try {
      const newCode = Math.random().toString(36).substring(2, 10)
      const { error } = await supabase
        .from('households')
        .update({ invite_code: newCode })
        .eq('id', currentHousehold.id)

      if (error) throw error

      setCurrentHousehold({ ...currentHousehold, invite_code: newCode })
      toast.success('New invite code generated! Old invite links are now invalidated.')
    } catch (err: any) {
      toast.error(err.message || 'Failed to regenerate code')
    } finally {
      setRegenerating(false)
    }
  }

  const isOwnerOrAdmin = userProfile?.role === 'owner' || userProfile?.role === 'admin'

  return (
    <div className="space-y-8 max-w-5xl mx-auto animate-fade-in-up">
      {/* Top Banner Studio Panel */}
      <div className="studio-panel ambient-glow-bg p-6 sm:p-8 space-y-6 relative overflow-hidden bg-white/80 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800/80 rounded-3xl shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="teal-badge text-[10px] uppercase tracking-wider px-3 py-0.5 font-extrabold flex items-center gap-1 rounded-full">
                <Sparkles className="h-3 w-3 animate-pulse" /> Household Roster
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Family Members</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Manage members, assign roles, and share invite parameters</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={handleCopyCode}
              variant="outline"
              className="border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-extrabold rounded-2xl gap-2 text-xs shadow-sm"
            >
              <Key className="h-4 w-4 text-indigo-500 dark:text-indigo-400" /> Copy Code ({currentHousehold?.invite_code})
            </Button>
            <Button
              onClick={handleCopyLink}
              className="teal-btn-primary font-extrabold rounded-2xl gap-2 text-xs shadow-md"
            >
              <Share2 className="h-4 w-4" /> Copy Invite Link
            </Button>
            {isOwnerOrAdmin && (
              <Button
                variant="ghost"
                onClick={handleRegenerateCode}
                disabled={regenerating}
                title="Regenerate Invite Code"
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-2xl h-10 w-10 p-0"
              >
                {regenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              </Button>
            )}
          </div>
        </div>

        {/* Quick Invite Box */}
        <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">Invite Link URL (Multi-Use)</h4>
            <p className="text-xs font-mono text-indigo-500 dark:text-indigo-400 truncate max-w-md">
              {typeof window !== 'undefined' ? `${window.location.origin}/invite/${currentHousehold?.invite_code}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleCopyLink} size="sm" className="teal-btn-primary font-extrabold rounded-xl text-xs shrink-0 shadow-sm">
              Copy Link
            </Button>
          </div>
        </div>
      </div>

      {/* Roster Cards Grid */}
      <div className="space-y-4">
        <h3 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="h-5 w-5 text-indigo-500 dark:text-indigo-400" /> Current Members ({members.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((member) => {
            const isOwner = member.role === 'owner'
            return (
              <Card key={member.id} className="studio-panel studio-panel-hover p-6 border-slate-200/80 dark:border-slate-800/80 text-center space-y-4 relative overflow-hidden bg-white/90 dark:bg-slate-900/90 rounded-3xl">
                <Avatar className="h-20 w-20 mx-auto shadow-md ring-4 ring-indigo-500/20">
                  <AvatarImage src={member.avatar_url || ''} />
                  <AvatarFallback className="bg-indigo-600 text-white font-extrabold text-xl">
                    {member.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                  </AvatarFallback>
                </Avatar>

                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-2">
                    <h4 className="font-extrabold text-lg text-slate-900 dark:text-white">{member.full_name}</h4>
                    {isOwner && <Crown className="h-4 w-4 text-amber-500" />}
                  </div>
                  <Badge className="teal-badge text-[10px] uppercase font-extrabold px-2.5 py-0.5 rounded-full">
                    {member.role}
                  </Badge>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-center gap-2">
                  <Link href={`/profile/${member.user_id}`} className="w-full">
                    <Button variant="outline" size="sm" className="w-full border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-extrabold rounded-xl text-xs shadow-xs">
                      View Profile
                    </Button>
                  </Link>
                </div>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
