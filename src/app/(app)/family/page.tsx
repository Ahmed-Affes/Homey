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
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import {
  Users,
  UserPlus,
  Copy,
  Key,
  MessageSquare,
  Shield,
  Award,
  Crown,
  Sparkles,
  Trash2,
  Mail,
  QrCode,
  Share2,
} from 'lucide-react'

export default function FamilyPage() {
  const supabase = createClient()
  const { currentHousehold, members, userProfile, setMembers } = useHouseholdStore()
  const [copyingCode, setCopyingCode] = useState(false)
  const [copyingLink, setCopyingLink] = useState(false)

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

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Top Banner Linear Card */}
      <div className="linear-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className="teal-badge text-[10px] uppercase font-bold">
                Household Roster
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Family Members</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Manage members, assign roles, and share invite parameters</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={handleCopyCode}
              variant="outline"
              className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-xl gap-2 text-xs"
            >
              <Key className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Copy Code ({currentHousehold?.invite_code})
            </Button>
            <Button
              onClick={handleCopyLink}
              className="teal-btn-primary font-bold rounded-xl gap-2 text-xs"
            >
              <Share2 className="h-4 w-4" /> Copy Invite Link
            </Button>
          </div>
        </div>

        {/* Quick Invite Box */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">Invite Link URL</h4>
            <p className="text-xs font-mono text-teal-600 dark:text-teal-400 truncate max-w-md">
              {typeof window !== 'undefined' ? `${window.location.origin}/invite/${currentHousehold?.invite_code}` : ''}
            </p>
          </div>
          <Button onClick={handleCopyLink} size="sm" className="teal-btn-primary font-bold rounded-lg text-xs shrink-0">
            Copy Link
          </Button>
        </div>
      </div>

      {/* Roster Cards Grid */}
      <div className="space-y-4">
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="h-5 w-5 text-teal-600 dark:text-teal-400" /> Current Members ({members.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((member) => {
            const isOwner = member.role === 'owner'
            return (
              <Card key={member.id} className="linear-card linear-card-hover p-6 border-slate-200 dark:border-slate-800 text-center space-y-4 relative overflow-hidden">
                <Avatar className="h-20 w-20 mx-auto shadow-md">
                  <AvatarImage src={member.avatar_url || ''} />
                  <AvatarFallback className="bg-teal-600 text-white font-extrabold text-xl">
                    {member.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                  </AvatarFallback>
                </Avatar>

                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-2">
                    <h4 className="font-extrabold text-lg text-slate-900 dark:text-white">{member.full_name}</h4>
                    {isOwner && <Crown className="h-4 w-4 text-amber-500" />}
                  </div>
                  <Badge className="teal-badge text-[10px] uppercase font-bold px-2.5 py-0.5">
                    {member.role}
                  </Badge>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2">
                  <Link href={`/profile/${member.user_id}`} className="w-full">
                    <Button variant="outline" size="sm" className="w-full border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-lg text-xs">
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
