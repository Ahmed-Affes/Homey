'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  MessageSquare,
  CheckSquare,
  Calendar,
  ChefHat,
  ListTodo,
  Users,
  Settings,
  Home,
  LogOut,
  Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getRoleLabelI18n } from '@/lib/roles'
import { useTranslation } from '@/components/providers/I18nProvider'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { usePresence } from '@/components/providers/PresenceProvider'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

const NAV_SECTIONS = [
  {
    labelKey: 'navSection.overview',
    items: [{ key: 'nav.dashboard', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    labelKey: 'navSection.connect',
    items: [{ key: 'nav.chat', href: '/chat', icon: MessageSquare }],
  },
  {
    labelKey: 'navSection.plan',
    items: [
      { key: 'nav.tasks', href: '/tasks', icon: CheckSquare },
      { key: 'nav.calendar', href: '/calendar', icon: Calendar },
      { key: 'nav.meals', href: '/meals', icon: ChefHat },
      { key: 'nav.lists', href: '/lists', icon: ListTodo },
    ],
  },
  {
    labelKey: 'navSection.household',
    items: [
      { key: 'nav.family', href: '/family', icon: Users },
      { key: 'nav.settings', href: '/settings', icon: Settings },
    ],
  },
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
    <aside className="hidden md:flex md:w-[272px] md:flex-col md:fixed md:inset-y-0 md:h-svh z-30 border-r border-border/50 bg-background/95 backdrop-blur-xl overflow-hidden">
      <div className="flex items-center gap-2.5 px-4 h-14 border-b border-border/40 shrink-0">
        <div className="relative h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">
          <Home className="h-3.5 w-3.5" strokeWidth={2.25} />
        </div>
        <div className="min-w-0">
          <span className="font-semibold text-sm tracking-tight text-foreground leading-none">Homey</span>
          <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{t('nav.tagline')}</p>
        </div>
      </div>

      <div className="px-3 pt-2 pb-1.5 shrink-0">
        <div className="rounded-lg border border-border/50 bg-secondary/30 px-2.5 py-2">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <p className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/80 truncate">
              {currentHousehold?.name || t('nav.defaultHousehold')}
            </p>
            <Badge variant="outline" className="text-[9px] px-1.5 py-0 shrink-0 capitalize border-border/60 h-4">
              {getRoleLabelI18n(userProfile?.role, t)}
            </Badge>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex -space-x-1.5">
              {members.slice(0, 4).map((m) => (
                <UserAvatar
                  key={m.id}
                  userId={m.user_id}
                  name={m.full_name}
                  src={m.avatar_url}
                  className="h-6 w-6 ring-2 ring-background"
                  fallbackClassName="bg-indigo-600 text-white text-[8px] font-medium"
                />
              ))}
            </div>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1 shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {onlineCount}/{members.length}
            </span>
          </div>
        </div>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain sidebar-nav-scroll px-2.5 py-0.5 space-y-2">
        {NAV_SECTIONS.map((section) => (
          <div key={section.labelKey}>
            <p className="px-2 mb-0.5 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/60">
              {t(section.labelKey)}
            </p>
            <div className="space-y-px">
              {section.items.map((item) => {
                const active = isActive(item.href)
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={cn(
                      'group relative flex items-center gap-2 px-2 py-1.5 text-[12px] font-medium rounded-md transition-all duration-200',
                      active
                        ? 'text-foreground bg-indigo-500/10'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r-full bg-indigo-500" />
                    )}
                    <span
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-md transition-colors shrink-0',
                        active
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                          : 'bg-secondary/40 text-muted-foreground group-hover:text-foreground'
                      )}
                    >
                      <item.icon className="h-3.5 w-3.5" strokeWidth={active ? 2.25 : 2} />
                    </span>
                    <span className="truncate">{t(item.key)}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-2.5 border-t border-border/40 shrink-0">
        <div className="flex items-center gap-2 p-1.5 rounded-lg bg-secondary/25 border border-border/40">
          <Link href={`/profile/${userProfile?.user_id}`} className="flex items-center gap-2 flex-1 min-w-0">
            <UserAvatar
              userId={userProfile?.user_id}
              name={userProfile?.full_name}
              src={userProfile?.avatar_url}
              className="h-7 w-7 ring-2 ring-indigo-500/15 shrink-0"
              fallbackClassName="bg-indigo-600 text-white text-[10px] font-medium"
              showPresence={false}
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground truncate leading-tight">{userProfile?.full_name || 'Member'}</p>
              <p className="text-[9px] text-muted-foreground flex items-center gap-0.5">
                <Sparkles className="h-2.5 w-2.5 text-indigo-500/70 shrink-0" />
                {t('nav.viewProfile')}
              </p>
            </div>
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
      </div>
    </aside>
  )
}
