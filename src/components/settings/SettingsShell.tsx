'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { getRoleLabel, getRoleLabelI18n } from '@/lib/roles'
import {
  User,
  Home,
  Download,
  LogOut,
  Bell,
  Save,
  FileText,
  MessageSquare,
  ChevronRight,
  Users,
  Key,
  Shield,
} from 'lucide-react'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getDirectMessageHref } from '@/lib/chat/dm'
import { PresenceStatusPicker } from '@/components/layout/PresenceStatusPicker'
import { PresenceLabel } from '@/components/ui/PresenceIndicator'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Profile, Household } from '@/types/database'

export type SettingsSection = 'profile' | 'household' | 'backups'

const NAV_IDS: SettingsSection[] = ['profile', 'household', 'backups']

interface SettingsShellProps {
  children: (section: SettingsSection) => React.ReactNode
  onSignOut: () => void
  userProfile: Profile | null
  currentHousehold: Household | null
  members: Profile[]
}

export function SettingsShell({
  children,
  onSignOut,
  userProfile,
  currentHousehold,
  members,
}: SettingsShellProps) {
  const [section, setSection] = useState<SettingsSection>('profile')
  const router = useRouter()
  const { t } = useTranslation()

  const otherMembers = members.filter((m) => m.user_id !== userProfile?.user_id)

  const navItems: { id: SettingsSection; icon: typeof User }[] = [
    { id: 'profile', icon: User },
    { id: 'household', icon: Home },
    { id: 'backups', icon: Download },
  ]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full min-w-0 items-start">
      {/* Left rail */}
      <aside className="lg:col-span-4 xl:col-span-3 space-y-3.5 lg:sticky lg:top-[5.5rem]">
        <div className="rounded-2xl border border-border/60 bg-card/40 overflow-hidden shadow-sm">
          <div className="px-3.5 py-2.5 border-b border-border/50 bg-secondary/30">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{t('settings.menu')}</p>
          </div>
          <nav className="p-2 space-y-1">
            {navItems.map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                title={`${t(`settings.${id}`)}: ${t(`settings.${id}Desc`)}`}
                className={cn(
                  'group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all',
                  section === id
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                )}
              >
                <div
                  className={cn(
                    'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                    section === id ? 'bg-white/20 text-white' : 'bg-secondary text-indigo-500 group-hover:bg-indigo-500/10'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-tight">{t(`settings.${id}`)}</p>
                  <p className={cn('text-[10.5px] leading-snug mt-0.5', section === id ? 'text-white/80' : 'text-muted-foreground')}>
                    {t(`settings.${id}Desc`)}
                  </p>
                </div>
              </button>
            ))}
          </nav>
        </div>

        <div className="rounded-2xl border border-border/60 bg-card/40 p-3.5 space-y-3 hidden lg:block shadow-sm">
          <div className="flex items-center gap-2.5">
            <UserAvatar
              userId={userProfile?.user_id}
              name={userProfile?.full_name}
              src={userProfile?.avatar_url}
              className="h-9 w-9 ring-2 ring-indigo-500/20"
              fallbackClassName="bg-indigo-600 text-white text-xs font-semibold"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{userProfile?.full_name}</p>
              <Badge variant="outline" className="text-[9px] mt-0.5 capitalize">{getRoleLabel(userProfile?.role)}</Badge>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/50">
            <span className="text-[10px] text-muted-foreground font-medium">{t('presence.setStatus')}</span>
            <PresenceStatusPicker compact />
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors border border-destructive/25"
          >
            <LogOut className="h-3.5 w-3.5" /> {t('nav.signOut')}
          </button>
        </div>
      </aside>

      {/* Mobile tabs */}
      <div className="flex gap-1.5 overflow-x-auto lg:hidden pb-1">
        {navItems.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={cn(
              'inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0',
              section === id ? 'bg-indigo-600 text-white' : 'bg-secondary/70 text-muted-foreground'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {t(`settings.${id}`)}
          </button>
        ))}
      </div>

      {/* Main */}
      <main className="lg:col-span-8 xl:col-span-6 min-w-0 space-y-3">
        <div className="rounded-2xl border border-border/60 bg-card/30 p-5 sm:p-6 lg:p-7 min-h-[360px] shadow-sm">
          {children(section)}
        </div>
        <p className="text-[11px] text-muted-foreground px-1">{t('settings.saveHint')}</p>
      </main>

      {/* Right rail */}
      <aside className="lg:col-span-12 xl:col-span-3 space-y-3.5 xl:sticky xl:top-[5.5rem]">
        <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-indigo-500/10 via-card/40 to-card/40 p-4 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Home className="h-4 w-4 text-indigo-500" />
            <p className="text-sm font-semibold">{t('settings.yourHousehold')}</p>
          </div>
          <p className="text-base font-semibold truncate">{currentHousehold?.name || '—'}</p>
          {currentHousehold?.invite_code && (
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Key className="h-3 w-3 shrink-0" />
              <span className="font-mono text-indigo-500 font-bold tracking-wider">{currentHousehold.invite_code}</span>
            </p>
          )}
          <Link href="/family">
            <Button variant="outline" size="sm" className="w-full h-8 rounded-xl gap-2 text-xs">
              <Users className="h-3.5 w-3.5" /> {t('settings.manageFamily')}
            </Button>
          </Link>
        </div>

        <div className="rounded-2xl border border-border/60 bg-card/40 overflow-hidden shadow-sm">
          <div className="px-3 py-2.5 border-b border-border/50 flex items-center justify-between">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-indigo-500" /> {t('settings.family')}
            </p>
            <Badge variant="secondary" className="text-[9px] h-5">{members.length}</Badge>
          </div>
          <div className="divide-y divide-border/40">
            {otherMembers.length === 0 ? (
              <p className="text-xs text-muted-foreground p-3 text-center">{t('settings.noOtherMembers')}</p>
            ) : (
              otherMembers.slice(0, 5).map((m) => (
                <div key={m.id} className="flex items-center gap-2 px-3 py-2 hover:bg-secondary/30 transition-colors">
                  <UserAvatar
                    userId={m.user_id}
                    name={m.full_name}
                    src={m.avatar_url}
                    className="h-7 w-7 shrink-0"
                    fallbackClassName="bg-indigo-600 text-white text-[9px]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{m.full_name}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground">{getRoleLabelI18n(m.role, t)}</span>
                      <PresenceLabel userId={m.user_id} />
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-indigo-500"
                    onClick={() => router.push(getDirectMessageHref(m.user_id))}
                    title={t('chat.send')}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </div>
          {otherMembers.length > 0 && (
            <Link href="/family" className="flex items-center justify-center gap-1 py-2.5 text-[11px] text-indigo-500 font-medium border-t border-border/50 hover:bg-secondary/30">
              {t('settings.viewRoster')} <ChevronRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        <div className="rounded-xl border border-border/60 bg-card/40 p-3 space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-1.5">{t('settings.quickLinks')}</p>
          {[
            { href: '/family', label: t('settings.inviteFamily'), icon: Users },
            { href: '/chat', label: t('settings.openChat'), icon: MessageSquare },
            { href: userProfile ? `/profile/${userProfile.user_id}` : '#', label: t('settings.viewMyProfile'), icon: User },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-2 p-2 rounded-lg hover:bg-secondary/60 transition-colors text-xs font-medium"
            >
              <link.icon className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
              {link.label}
            </Link>
          ))}
        </div>

        <div className="lg:hidden">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-destructive border border-destructive/25 bg-card/40"
          >
            <LogOut className="h-4 w-4" /> {t('nav.signOut')}
          </button>
        </div>
      </aside>
    </div>
  )
}

export { Bell, Save, FileText, Download, Shield }
