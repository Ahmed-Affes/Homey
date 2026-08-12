'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Crown, Key, Share2, RefreshCw, Loader2, Mail, MessageSquare, User, UserMinus, ArrowUpCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import type { Profile } from '@/types/database'
import { getRoleLabel, ROLE_DESCRIPTIONS, canRemoveTargetMember } from '@/lib/roles'
import { getDirectMessageHref } from '@/lib/chat/dm'
import { PresenceLabel } from '@/components/ui/PresenceIndicator'

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  admin: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
  member: 'bg-secondary text-muted-foreground border-border',
  child: 'bg-violet-500/10 text-violet-600 border-violet-500/20',
  guest: 'bg-secondary text-muted-foreground border-border',
}

interface FamilyRosterViewProps {
  members: Profile[]
  inviteCode?: string
  inviteUrl: string
  canRemoveMembers: boolean
  canPromoteChildren: boolean
  isOwner: boolean
  regenerating: boolean
  currentUserId?: string
  actorRole?: string
  kickingId?: string | null
  promotingId?: string | null
  onKickMember?: (userId: string, name: string) => void
  onPromoteToAdult?: (userId: string, name: string) => void
  onCopyCode: () => void
  onCopyLink: () => void
  onRegenerate: () => void
}

export function FamilyRosterView({
  members,
  inviteCode,
  inviteUrl,
  canRemoveMembers,
  canPromoteChildren,
  isOwner,
  regenerating,
  currentUserId,
  actorRole,
  kickingId,
  promotingId,
  onKickMember,
  onPromoteToAdult,
  onCopyCode,
  onCopyLink,
  onRegenerate,
}: FamilyRosterViewProps) {
  const router = useRouter()
  const owners = members.filter((m) => m.role === 'owner' || m.role === 'admin')
  const rest = members.filter((m) => m.role !== 'owner' && m.role !== 'admin')

  const showPromote = (m: Profile) =>
    canPromoteChildren &&
    onPromoteToAdult &&
    m.role === 'child' &&
    m.user_id !== currentUserId

  const showKick = (m: Profile) =>
    canRemoveMembers &&
    onKickMember &&
    m.user_id !== currentUserId &&
    canRemoveTargetMember(actorRole, m.role)

  return (
    <div className="flex flex-col xl:flex-row gap-6 min-w-0 w-full">
      <div className="flex-1 min-w-0 space-y-6">
        {/* Org chart style — leadership row */}
        {owners.length > 0 && (
          <div className="space-y-3">
            <p className="section-label px-1">Household leads</p>
            <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
              {owners.map((m, i) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="studio-panel p-3 flex flex-col items-center text-center w-[148px] shrink-0 relative overflow-hidden"
                >
                  {m.role === 'owner' && <Crown className="absolute top-2.5 right-2.5 h-4 w-4 text-amber-500" />}
                  <UserAvatar
                    userId={m.user_id}
                    name={m.full_name}
                    src={m.avatar_url}
                    className="h-14 w-14 ring-2 ring-indigo-500/20 mb-2"
                    fallbackClassName="bg-indigo-600 text-white"
                  />
                  <p className="text-sm font-medium truncate w-full px-1">{m.full_name}</p>
                  <Badge className={cn('text-[9px] mt-1 border', ROLE_COLORS[m.role] || ROLE_COLORS.member)}>{getRoleLabel(m.role)}</Badge>
                  <div className="flex w-full gap-2 mt-3 px-0.5">
                    <Link href={`/profile/${m.user_id}`} className="flex-1 min-w-0">
                      <Button variant="outline" size="sm" className="w-full h-8 text-[10px] gap-1 px-2">
                        <User className="h-3 w-3 shrink-0" /> Profile
                      </Button>
                    </Link>
                    {m.user_id !== currentUserId && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 min-w-0 h-8 text-[10px] gap-1 px-2 text-indigo-500 border-indigo-500/30"
                        onClick={() => router.push(getDirectMessageHref(m.user_id))}
                      >
                        <MessageSquare className="h-3 w-3 shrink-0" /> Message
                      </Button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
            {rest.length > 0 && <div className="flex justify-center"><div className="w-px h-6 bg-border" /></div>}
          </div>
        )}

        {/* Member table — scrollable after 5 rows */}
        <div className="studio-panel overflow-hidden flex flex-col max-h-[min(420px,50vh)]">
          <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between shrink-0">
            <p className="text-sm font-semibold">Roster</p>
            <Badge variant="secondary" className="text-[10px]">{members.length} total</Badge>
          </div>
          <div className="divide-y divide-border/60 overflow-y-auto flex-1 min-h-0">
            {members.map((m, i) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-3 px-4 py-3 hover:bg-secondary/30 transition-colors group"
              >
                <UserAvatar
                  userId={m.user_id}
                  name={m.full_name}
                  src={m.avatar_url}
                  className="h-9 w-9"
                  fallbackClassName="bg-indigo-600 text-white text-xs"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate flex items-center gap-1.5">
                    {m.full_name}
                    {m.role === 'owner' && <Crown className="h-3 w-3 text-amber-500 shrink-0" />}
                  </p>
                  <PresenceLabel userId={m.user_id} />
                </div>
                <div className="flex gap-1 shrink-0">
                  <Link href={`/profile/${m.user_id}`}>
                    <Button variant="ghost" size="sm" className="h-7 text-[11px] gap-1 px-2">
                      <User className="h-3 w-3" /> Profile
                    </Button>
                  </Link>
                  {m.user_id !== currentUserId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] gap-1 px-2 text-indigo-500"
                      onClick={() => router.push(getDirectMessageHref(m.user_id))}
                    >
                      <MessageSquare className="h-3 w-3" /> Message
                    </Button>
                  )}
                  {showPromote(m) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] gap-1 px-2 text-indigo-500"
                      disabled={promotingId === m.user_id}
                      onClick={() => onPromoteToAdult?.(m.user_id, m.full_name || 'Member')}
                    >
                      {promotingId === m.user_id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ArrowUpCircle className="h-3 w-3" />
                      )}
                      Upgrade
                    </Button>
                  )}
                  {showKick(m) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] gap-1 px-2 text-destructive hover:text-destructive"
                      disabled={kickingId === m.user_id}
                      onClick={() => onKickMember?.(m.user_id, m.full_name || 'Member')}
                    >
                      {kickingId === m.user_id ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserMinus className="h-3 w-3" />}
                      Remove
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Invite sidebar */}
      <div className="xl:w-80 shrink-0 space-y-4">
        <div className="studio-panel p-5 space-y-4 border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 to-violet-500/5">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-indigo-500" />
            <p className="text-sm font-semibold">Invite family</p>
          </div>
          <p className="text-xs text-muted-foreground">Share your household code or link — members can join instantly.</p>

          <div className="p-3 rounded-lg bg-secondary/60 border border-border font-mono text-center text-sm text-indigo-500 tracking-widest">
            {inviteCode || '——'}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm" className="h-9 text-xs gap-1 rounded-lg" onClick={onCopyCode}>
              <Key className="h-3.5 w-3.5" /> Code
            </Button>
            <Button size="sm" className="h-9 text-xs teal-btn-primary rounded-lg gap-1" onClick={onCopyLink}>
              <Share2 className="h-3.5 w-3.5" /> Link
            </Button>
          </div>

          <p className="text-[10px] text-muted-foreground break-all font-mono leading-relaxed">{inviteUrl}</p>

          {isOwner && (
            <Button variant="ghost" size="sm" className="w-full h-8 text-xs gap-1" onClick={onRegenerate} disabled={regenerating}>
              {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Regenerate code
            </Button>
          )}
        </div>

        <div className="studio-panel p-4 space-y-3">
          <p className="section-label">Household roles</p>
          <ul className="text-[11px] text-muted-foreground space-y-2">
            {(['owner', 'admin', 'member', 'child'] as const).map((role) => (
              <li key={role}>
                <span className="font-medium text-foreground">{getRoleLabel(role)}</span>
                {' — '}
                {ROLE_DESCRIPTIONS[role]}
              </li>
            ))}
          </ul>
        </div>

        <div className="studio-panel p-4 space-y-2">
          <p className="section-label">Quick tips</p>
          <ul className="text-[11px] text-muted-foreground space-y-1.5 list-disc pl-4">
            <li>Each member gets their own profile & points</li>
            <li>Children can upgrade to Adult in Settings when they grow up</li>
            <li>Owners can regenerate the invite code anytime</li>
            <li>Links work multiple times until regenerated</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
