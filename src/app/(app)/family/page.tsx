'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Users, Key, Copy, Shield, UserCheck } from 'lucide-react'
import { Profile, UserRole } from '@/types/database'

export default function FamilyPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members, setMembers } = useHouseholdStore()

  const [loading, setLoading] = useState(false)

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

  const copyInviteLink = () => {
    if (currentHousehold?.invite_code) {
      const link = `${window.location.origin}/invite/${currentHousehold.invite_code}`
      navigator.clipboard.writeText(link)
      toast.success('Invite link copied to clipboard!')
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-indigo-400" /> Household Members
          </h1>
          <p className="text-xs text-slate-400">Manage member roles and invite family members</p>
        </div>

        <Button
          onClick={copyInviteLink}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl gap-2 shadow-lg shadow-indigo-600/30"
        >
          <Copy className="h-4 w-4" /> Copy Invite Link
        </Button>
      </div>

      {/* Invite Info Card */}
      <Card className="p-6 bg-slate-900/90 border-slate-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
            <Key className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Household Invite Code</h3>
            <span className="text-xs font-mono font-semibold text-indigo-300">{currentHousehold?.invite_code}</span>
          </div>
        </div>
        <p className="text-xs text-slate-400 max-w-xs text-center sm:text-right">
          Share this code or link with family members to join &quot;{currentHousehold?.name}&quot;.
        </p>
      </Card>

      {/* Members List */}
      <div className="space-y-3">
        {members.map((m) => {
          const isOwnerOrAdmin = userProfile?.role === 'owner' || userProfile?.role === 'admin'
          return (
            <Card
              key={m.id}
              className="p-4 bg-slate-900/90 border-slate-800 rounded-2xl flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={m.avatar_url || ''} />
                  <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                    {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-bold text-sm text-white">{m.full_name}</h3>
                  <Badge variant="outline" className="text-[10px] capitalize border-indigo-500/30 text-indigo-300">
                    {m.role}
                  </Badge>
                </div>
              </div>

              {isOwnerOrAdmin && m.user_id !== userProfile?.user_id && (
                <Select value={m.role} onValueChange={(val) => val && handleRoleChange(m.user_id, val as UserRole)}>
                  <SelectTrigger className="w-32 bg-slate-950 border-slate-800 text-xs text-white rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-800 text-white text-xs">
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="child">Child</SelectItem>
                    <SelectItem value="guest">Guest</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
