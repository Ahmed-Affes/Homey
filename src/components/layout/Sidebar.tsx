'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  MessageSquare,
  CheckSquare,
  Calendar,
  ListTodo,
  Users,
  Settings,
  Home,
  LogOut,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getRoleLabelI18n } from '@/lib/roles'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { usePresence } from '@/components/providers/PresenceProvider'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

const NAV_ITEMS = [
  { key: 'nav.dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'nav.chat', href: '/chat', icon: MessageSquare },
  { key: 'nav.tasks', href: '/tasks', icon: CheckSquare },
  { key: 'nav.calendar', href: '/calendar', icon: Calendar },
  { key: 'nav.lists', href: '/lists', icon: ListTodo },
  { key: 'nav.family', href: '/family', icon: Users },
  { key: 'nav.settings', href: '/settings', icon: Settings },
] as const

export function Sidebar() {
  const pathname = usePathname()
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members, setCurrentHousehold, setUserProfile } = useHouseholdStore()
  const { onlineCount } = usePresence()

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      setCurrentHousehold(null)
      setUserProfile(null)
      toast.success(t('menu.signedOut'))
      window.location.href = '/login'
    } catch {
      window.location.href = '/login'
    }
  }

  const isActive = (href: string) =>
    pathname === href || (href !== '/dashboard' && pathname.startsWith(href))

  return (
    <aside className="hidden md:flex md:w-[240px] md:flex-col md:fixed md:inset-y-0 z-30 border-r border-border/50 bg-background/95 backdrop-blur-xl">
      <div className="flex items-center gap-2.5 px-4 h-14 border-b border-border/40 shrink-0">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shrink-0">
          <Home className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm leading-none truncate">Homey</p>
          <p className="text-[10px] text-muted-foreground truncate mt-0.5">
            {currentHousehold?.name || t('nav.defaultHousehold')} · {onlineCount}/{members.length} {t('nav.onlineShort')}
          </p>
        </div>
      </div>

      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-hidden">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href)
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                'relative flex items-center gap-2.5 px-2.5 py-2 text-[13px] font-medium rounded-lg transition-colors',
                active
                  ? 'text-foreground bg-indigo-500/10'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r-full bg-indigo-500" />
              )}
              <item.icon className={cn('h-4 w-4 shrink-0', active && 'text-indigo-500')} />
              <span className="truncate">{t(item.key)}</span>
            </Link>
          )
        })}
      </nav>

      <div className="p-2 border-t border-border/40 shrink-0">
        <div className="flex items-center gap-2 px-1.5 py-1.5 rounded-lg hover:bg-secondary/40 transition-colors">
          <Link href={`/profile/${userProfile?.user_id}`} className="flex items-center gap-2 flex-1 min-w-0">
            <UserAvatar
              userId={userProfile?.user_id}
              name={userProfile?.full_name}
              src={userProfile?.avatar_url}
              className="h-7 w-7 shrink-0"
              fallbackClassName="bg-indigo-600 text-white text-[10px]"
              showPresence={false}
            />
            <span className="text-xs font-medium truncate">{userProfile?.full_name || 'Member'}</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
            title={t('nav.signOut')}
          >
            <LogOut className="h-3.5 w-3.5" />
          </Button>
        </div>
        <p className="text-[9px] text-muted-foreground text-center mt-1 capitalize">{getRoleLabelI18n(userProfile?.role, t)}</p>
      </div>
    </aside>
  )
}
