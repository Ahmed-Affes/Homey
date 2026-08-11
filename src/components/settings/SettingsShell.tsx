'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { getRoleLabel } from '@/lib/roles'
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
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getDirectMessageHref } from '@/lib/chat/dm'
import type { Profile, Household } from '@/types/database'

export type SettingsSection = 'profile' | 'household' | 'backups'

const NAV: { id: SettingsSection; label: string; desc: string; icon: typeof User }[] = [
  { id: 'profile', label: 'Profile', desc: 'Account & security', icon: User },
  { id: 'household', label: 'Household', desc: 'Name & invites', icon: Home },
  { id: 'backups', label: 'Backups', desc: 'Export & reports', icon: Download },
]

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

  const otherMembers = members.filter((m) => m.user_id !== userProfile?.user_id)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 w-full min-w-0">
      {/* Left nav — vertical on desktop */}
      <aside className="lg:col-span-3 xl:col-span-2 space-y-3">
        <div className="studio-panel p-2 hidden lg:block">
          <nav className="space-y-0.5">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                  section === item.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/80'
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className={cn('text-[10px] truncate', section === item.id ? 'text-white/70' : 'text-muted-foreground')}>
                    {item.desc}
                  </p>
                </div>
              </button>
            ))}
          </nav>
        </div>

        {/* Mobile / tablet horizontal tabs */}
        <div className="flex flex-wrap gap-2 lg:hidden">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors shrink-0',
                section === item.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-secondary/70 text-muted-foreground hover:text-foreground hover:bg-secondary'
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </div>

        {/* Account card — desktop left column bottom */}
        <div className="studio-panel p-4 hidden lg:block space-y-3">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 ring-2 ring-indigo-500/20">
              <AvatarImage src={userProfile?.avatar_url || ''} />
              <AvatarFallback className="bg-indigo-600 text-white text-xs">
                {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{userProfile?.full_name}</p>
              <Badge className="teal-badge text-[9px] mt-0.5">{getRoleLabel(userProfile?.role)}</Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors border border-destructive/20"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="lg:col-span-6 xl:col-span-7 min-w-0">
        <div className="studio-panel p-5 sm:p-6 lg:p-8 min-h-[420px]">
          {children(section)}
        </div>
        <p className="text-[11px] text-muted-foreground mt-3 px-1">
          Changes save per section when you click Save.
        </p>
      </main>

      {/* Right sidebar — fills empty space */}
      <aside className="lg:col-span-3 space-y-4">
        {/* Household summary */}
        <div className="studio-panel p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Home className="h-4 w-4 text-indigo-500" />
            <p className="text-sm font-semibold">Your household</p>
          </div>
          <div>
            <p className="text-base font-medium truncate">{currentHousehold?.name || 'No household'}</p>
            {currentHousehold?.invite_code && (
              <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                <Key className="h-3 w-3" />
                Code: <span className="font-mono text-indigo-500">{currentHousehold.invite_code}</span>
              </p>
            )}
          </div>
          <Link href="/family">
            <Button variant="outline" size="sm" className="w-full h-9 rounded-lg gap-2 text-xs">
              <Users className="h-3.5 w-3.5" /> Manage family
            </Button>
          </Link>
        </div>

        {/* Family members — quick access */}
        <div className="studio-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between">
            <p className="text-sm font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-500" /> Family
            </p>
            <Badge variant="secondary" className="text-[10px]">{members.length}</Badge>
          </div>
          <div className="divide-y divide-border/60 max-h-[320px] overflow-y-auto">
            {otherMembers.length === 0 ? (
              <p className="text-xs text-muted-foreground p-4 text-center">No other members yet.</p>
            ) : (
              otherMembers.map((m) => (
                <div key={m.id} className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary/30 transition-colors">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarImage src={m.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white text-[10px]">
                      {m.full_name?.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{m.full_name}</p>
                    <p className="text-[10px] text-muted-foreground">{getRoleLabel(m.role)}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Link href={`/profile/${m.user_id}`}>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="View profile">
                        <User className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-indigo-500"
                      title="Send message"
                      onClick={() => router.push(getDirectMessageHref(m.user_id))}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
          {otherMembers.length > 0 && (
            <div className="p-3 border-t border-border/60">
              <Link href="/family" className="text-[11px] text-indigo-500 font-medium hover:underline flex items-center gap-1">
                View full roster <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </div>

        {/* Quick links */}
        <div className="studio-panel p-4 space-y-2">
          <p className="section-label">Quick links</p>
          {[
            { href: '/family', label: 'Invite family members', icon: Users },
            { href: '/chat', label: 'Open family chat', icon: MessageSquare },
            { href: userProfile ? `/profile/${userProfile.user_id}` : '#', label: 'View my profile', icon: User },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-secondary/60 transition-colors text-xs font-medium"
            >
              <link.icon className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
              {link.label}
            </Link>
          ))}
        </div>

        {/* Mobile sign out */}
        <button
          type="button"
          onClick={onSignOut}
          className="lg:hidden w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors border border-destructive/20 studio-panel"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </aside>
    </div>
  )
}

export { Bell, Save, FileText, Download }
