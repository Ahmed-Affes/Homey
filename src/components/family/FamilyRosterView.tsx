'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Crown,
  Key,
  Share2,
  RefreshCw,
  Loader2,
  Mail,
  MessageSquare,
  User,
  UserMinus,
  ArrowUpCircle,
  Shield,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import type { Profile } from '@/types/database'
import { getRoleLabel, ROLE_DESCRIPTIONS, canRemoveTargetMember } from '@/lib/roles'
import type { InviteRole } from '@/lib/invites'
import { INVITE_ROLE_OPTIONS } from '@/lib/invites'
import { getDirectMessageHref } from '@/lib/chat/dm'
import { PresenceLabel } from '@/components/ui/PresenceIndicator'
import { useTranslation } from '@/components/providers/I18nProvider'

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
  onCopyRoleLink: (role: InviteRole) => void
  copyingRole?: InviteRole | null
  onRegenerate: () => void
}

function LeadRow({
  member,
  currentUserId,
  onMessage,
  t,
}: {
  member: Profile
  currentUserId?: string
  onMessage: (userId: string) => void
  t: (key: string, params?: Record<string, string | number>) => string
}) {
  const isOwner = member.role === 'owner'

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'relative flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border transition-colors',
        isOwner
          ? 'border-amber-500/25 bg-gradient-to-r from-amber-500/8 via-transparent to-indigo-500/5'
          : 'border-border/60 bg-secondary/25'
      )}
    >
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <UserAvatar
          userId={member.user_id}
          name={member.full_name}
          src={member.avatar_url}
          className="h-14 w-14 sm:h-16 sm:w-16 ring-2 ring-indigo-500/20 shrink-0"
          fallbackClassName="bg-indigo-600 text-white text-lg"
        />
        <div className="min-w-0 flex-1">
          <p className="text-base sm:text-lg font-semibold truncate flex items-center gap-1.5">
            {member.full_name}
            {isOwner && <Crown className="h-4 w-4 text-amber-500 shrink-0" />}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Badge className={cn('text-[10px] border capitalize', ROLE_COLORS[member.role] || ROLE_COLORS.member)}>
              {getRoleLabel(member.role)}
            </Badge>
            <PresenceLabel userId={member.user_id} />
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5 hidden sm:block">
            {isOwner ? t('family.ownerDesc') : t('family.adminDesc')}
          </p>
        </div>
      </div>

      <div className="flex gap-2 shrink-0 sm:ml-auto w-full sm:w-auto">
        <Link href={`/profile/${member.user_id}`} className="flex-1 sm:flex-initial">
          <Button variant="outline" size="sm" className="w-full sm:w-auto h-9 text-xs gap-1.5 px-4 rounded-lg">
            <User className="h-3.5 w-3.5" /> {t('family.profile')}
          </Button>
        </Link>
        {member.user_id !== currentUserId && (
          <Button
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-initial h-9 text-xs gap-1.5 px-4 rounded-lg text-indigo-600 dark:text-indigo-400 border-indigo-500/30"
            onClick={() => onMessage(member.user_id)}
          >
            <MessageSquare className="h-3.5 w-3.5" /> {t('family.message')}
          </Button>
        )}
      </div>
    </motion.div>
  )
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
  onCopyRoleLink,
  copyingRole,
  onRegenerate,
}: FamilyRosterViewProps) {
  const router = useRouter()
  const { t } = useTranslation()
  const leads = members.filter((m) => m.role === 'owner' || m.role === 'admin')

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
      <div className="flex-1 min-w-0 space-y-5">
        {leads.length > 0 && (
          <div className="studio-panel p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3 px-0.5">
              <div>
                <p className="section-label mb-1">{t('family.householdLeads')}</p>
                <p className="text-xs text-muted-foreground">{t('family.leadsSubtitle')}</p>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0">
                <Shield className="h-3.5 w-3.5 text-amber-500" />
                {t('family.membersManaged', { n: members.length })}
              </div>
            </div>
            <div className="space-y-2">
              {leads.map((m) => (
                <LeadRow
                  key={m.id}
                  member={m}
                  currentUserId={currentUserId}
                  onMessage={(id) => router.push(getDirectMessageHref(id))}
                  t={t}
                />
              ))}
            </div>
          </div>
        )}

        <div className="studio-panel overflow-hidden flex flex-col max-h-[min(420px,50vh)]">
          <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between shrink-0">
            <p className="text-sm font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              {t('family.roster')}
            </p>
            <Badge variant="secondary" className="text-[10px]">
              {t('family.rosterTotal', { n: members.length })}
            </Badge>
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
                    {(m.role === 'admin') && (
                      <Badge variant="outline" className="text-[9px] py-0 px-1.5 h-4 capitalize">
                        {getRoleLabel(m.role)}
                      </Badge>
                    )}
                  </p>
                  <PresenceLabel userId={m.user_id} />
                </div>
                <div className="flex gap-1 shrink-0 flex-wrap justify-end">
                  <Link href={`/profile/${m.user_id}`}>
                    <Button variant="ghost" size="sm" className="h-7 text-[11px] gap-1 px-2">
                      <User className="h-3 w-3" /> {t('family.profile')}
                    </Button>
                  </Link>
                  {m.user_id !== currentUserId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] gap-1 px-2 text-indigo-500"
                      onClick={() => router.push(getDirectMessageHref(m.user_id))}
                    >
                      <MessageSquare className="h-3 w-3" /> {t('family.message')}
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
                      {t('family.upgrade')}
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
                      {t('family.remove')}
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <div className="xl:w-80 shrink-0 space-y-4">
        <div className="studio-panel p-5 space-y-4 border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 to-violet-500/5">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-indigo-500" />
            <p className="text-sm font-semibold">{t('family.inviteFamily')}</p>
          </div>
          <p className="text-xs text-muted-foreground">{t('family.inviteDesc')}</p>

          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{t('family.roleInviteLinks')}</p>
            {INVITE_ROLE_OPTIONS.map(({ value, label }) => (
              <Button
                key={value}
                variant="outline"
                size="sm"
                className="w-full h-9 text-xs gap-1.5 rounded-lg justify-start"
                disabled={!!copyingRole}
                onClick={() => onCopyRoleLink(value)}
              >
                {copyingRole === value ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                {t('family.copyRoleLink', { role: label })}
              </Button>
            ))}
          </div>

          <div className="p-3 rounded-lg bg-secondary/60 border border-border font-mono text-center text-sm text-indigo-500 tracking-widest">
            {inviteCode || '——'}
          </div>

          <Button variant="outline" size="sm" className="w-full h-9 text-xs gap-1 rounded-lg" onClick={onCopyCode}>
            <Key className="h-3.5 w-3.5" /> {t('family.copyCode')}
          </Button>

          <p className="text-[10px] text-muted-foreground break-all font-mono leading-relaxed">{inviteUrl}</p>

          {isOwner && (
            <Button variant="ghost" size="sm" className="w-full h-8 text-xs gap-1" onClick={onRegenerate} disabled={regenerating}>
              {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {t('family.regenerateCode')}
            </Button>
          )}
        </div>

        <div className="studio-panel p-4 space-y-3">
          <p className="section-label">{t('family.householdRoles')}</p>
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
          <p className="section-label">{t('family.quickTips')}</p>
          <ul className="text-[11px] text-muted-foreground space-y-1.5 list-disc pl-4">
            <li>{t('family.tip1')}</li>
            <li>{t('family.tip2')}</li>
            <li>{t('family.tip3')}</li>
            <li>{t('family.tip4')}</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
