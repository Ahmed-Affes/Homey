'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import {
  Users,
  Key,
  Copy,
  Shield,
  UserCheck,
  Sparkles,
  MessageSquare,
  User,
  Award,
  Crown,
  Share2,
} from 'lucide-react'
import { Profile, UserRole } from '@/types/database'

export default function FamilyPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members, setMembers } = useHouseholdStore()

  const handleRoleChange = async (targetUserId: string, newRole: UserRole) => {
    try {
      await supabase
        .from('household_members')
        .update({ role: newRole })
        .eq('household_id', currentHousehold!.id)
        .eq('user_id', targetUserId)

      await supabase.from('profiles').update({ role: newRole }).eq('user_id', targetUserId)

      toast.success('Member role updated!')
      setMembers(members.map((m) => (m.user_id === targetUserId ? { ...m, role: newRole } : m)))
    } catch (err: any) {
      toast.error(err.message || 'Failed to update role')
    }
  }

  const handleCopyLink = async () => {
    if (currentHousehold?.invite_code) {
      const link = `${window.location.origin}/invite/${currentHousehold.invite_code}`
      const ok = await copyToClipboard(link)
      if (ok) toast.success('Invite link copied to clipboard!')
      else toast.info(`Invite link: ${link}`)
    }
  }

  const handleCopyCode = async () => {
    if (currentHousehold?.invite_code) {
      const ok = await copyToClipboard(currentHousehold.invite_code)
      if (ok) toast.success('Invite code copied!')
      else toast.info(`Invite code: ${currentHousehold.invite_code}`)
    }
  }

  const isOwnerOrAdmin = userProfile?.role === 'owner' || userProfile?.role === 'admin'

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header Banner - Parity with Tasks & Calendar */}
      <div className="clay-card-indigo p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-300 animate-pulse" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">Family Roster</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">Household Members</h1>
          <p className="text-slate-300 text-sm font-medium">Manage family roles, view member stats, and share invite codes</p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={handleCopyLink}
            className="clay-btn-primary text-white font-bold rounded-2xl px-5 h-11 gap-2 shadow-xl shadow-indigo-600/30 text-sm"
          >
            <Share2 className="h-4 w-4" /> Share Invite Link
          </Button>
        </div>
      </div>

      {/* Invite Code Widget Card */}
      <Card className="clay-card p-6 border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill shrink-0">
            <Key className="h-6 w-6" />
          </div>
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-xs font-bold uppercase text-slate-400">Invite Code</span>
            <div className="text-xl font-mono font-extrabold text-indigo-300 tracking-wider">
              {currentHousehold?.invite_code || 'N/A'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Button
            onClick={handleCopyCode}
            variant="outline"
            className="border-slate-800 bg-slate-900/80 text-slate-200 hover:bg-slate-800 font-bold rounded-xl h-11 text-xs gap-1.5 flex-1 sm:flex-none"
          >
            <Copy className="h-4 w-4 text-indigo-400" /> Copy Code
          </Button>
          <Button
            onClick={handleCopyLink}
            variant="outline"
            className="border-slate-800 bg-slate-900/80 text-slate-200 hover:bg-slate-800 font-bold rounded-xl h-11 text-xs gap-1.5 flex-1 sm:flex-none"
          >
            <Share2 className="h-4 w-4 text-purple-400" /> Copy Link
          </Button>
        </div>
      </Card>

      {/* Members Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-400" /> Active Family ({members.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {members.map((m) => (
            <Card
              key={m.id}
              className="clay-card p-6 border-slate-800 hover:border-indigo-500/40 transition-all space-y-5 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar className="h-14 w-14 ring-2 ring-indigo-500/30 clay-pill shrink-0">
                    <AvatarImage src={m.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white font-extrabold text-base">
                      {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                    </AvatarFallback>
                  </Avatar>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-lg text-white">{m.full_name}</h3>
                      {m.role === 'owner' && <Crown className="h-4 w-4 text-amber-400" />}
                    </div>
                    <Badge className="clay-badge text-[10px] uppercase bg-slate-900 text-indigo-300 border-indigo-500/30 font-bold px-2.5 py-0.5">
                      {m.role}
                    </Badge>
                  </div>
                </div>

                {isOwnerOrAdmin && m.user_id !== userProfile?.user_id && (
                  <Select value={m.role} onValueChange={(val) => val && handleRoleChange(m.user_id, val as UserRole)}>
                    <SelectTrigger className="w-28 bg-slate-950/80 border-slate-800 text-xs font-bold text-white rounded-xl h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="child">Child</SelectItem>
                      <SelectItem value="guest">Guest</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Footer Actions */}
              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-3">
                <Link href={`/profile/${m.user_id}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full border-slate-800 bg-slate-900/80 text-slate-200 hover:bg-slate-800 font-bold rounded-xl text-xs gap-1.5">
                    <User className="h-4 w-4 text-indigo-400" /> View Profile
                  </Button>
                </Link>

                <Link href="/chat" className="flex-1">
                  <Button size="sm" className="w-full clay-btn-primary text-white font-bold rounded-xl text-xs gap-1.5">
                    <MessageSquare className="h-4 w-4" /> Message
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
