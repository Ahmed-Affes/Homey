'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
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
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { PresenceDot } from '@/components/ui/PresenceIndicator'

const NAV_KEYS = [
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
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, setCurrentHousehold, setUserProfile } = useHouseholdStore()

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

  return (
    <aside className="hidden md:flex md:w-[260px] md:flex-col md:fixed md:inset-y-0 z-30 glass-panel border-r border-border/60">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 h-[4.5rem] border-b border-border/60">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25 shrink-0">
          <Home className="h-4.5 w-4.5" />
        </div>
        <div>
          <span className="font-semibold text-base tracking-tight text-foreground">Homey</span>
          <p className="text-[10px] text-muted-foreground font-medium tracking-wide uppercase">Family OS</p>
        </div>
      </div>

      {/* Household pill */}
      <div className="px-4 pt-4">
        <div className="px-3.5 py-3 rounded-xl bg-secondary/60 border border-border/60">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="section-label mb-0.5">Household</p>
              <p className="text-sm font-medium text-foreground truncate">
                {currentHousehold?.name || 'My Family'}
              </p>
            </div>
            <Badge variant="secondary" className="teal-badge text-[10px] px-2 py-0 shrink-0 capitalize">
              {getRoleLabelI18n(userProfile?.role, t)}
            </Badge>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV_KEYS.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
          return (
            <Link key={item.key} href={item.href} className="block relative">
              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-lg bg-indigo-500/10 border border-indigo-500/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span
                className={cn(
                  'relative flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors',
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                )}
              >
                <item.icon className={cn('h-4 w-4 shrink-0', isActive && 'text-indigo-500 dark:text-indigo-400')} />
                {t(item.key)}
              </span>
            </Link>
          )
        })}
      </nav>

      {/* Profile footer */}
      <div className="p-3 border-t border-border/60">
        <div className="flex items-center gap-2 p-2 rounded-xl hover:bg-secondary/50 transition-colors">
          <Link href={`/profile/${userProfile?.user_id}`} className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="relative shrink-0">
              <Avatar className="h-8 w-8 ring-2 ring-indigo-500/20 shrink-0">
                <AvatarImage src={userProfile?.avatar_url || ''} />
                <AvatarFallback className="bg-indigo-600 text-white text-xs font-medium">
                  {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                </AvatarFallback>
              </Avatar>
              {userProfile?.user_id && <PresenceDot userId={userProfile.user_id} className="h-2 w-2" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{userProfile?.full_name || 'Member'}</p>
              <p className="text-[11px] text-indigo-500 dark:text-indigo-400">{t('nav.viewProfile')}</p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
            title={t('nav.signOut')}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </aside>
  )
}
