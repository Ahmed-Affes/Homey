'use client'

import { useState, useEffect } from 'react'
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
  BookHeart,
  Settings,
  Home,
  LogOut,
  Sparkles,
  ChevronDown,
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
    id: 'overview',
    labelKey: 'navSection.overview',
    items: [{ key: 'nav.dashboard', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'connect',
    labelKey: 'navSection.connect',
    items: [{ key: 'nav.chat', href: '/chat', icon: MessageSquare }],
  },
  {
    id: 'plan',
    labelKey: 'navSection.plan',
    items: [
      { key: 'nav.tasks', href: '/tasks', icon: CheckSquare },
      { key: 'nav.calendar', href: '/calendar', icon: Calendar },
      { key: 'nav.meals', href: '/meals', icon: ChefHat },
      { key: 'nav.lists', href: '/lists', icon: ListTodo },
    ],
  },
  {
    id: 'household',
    labelKey: 'navSection.household',
    items: [
      { key: 'nav.memories', href: '/memories', icon: BookHeart },
      { key: 'nav.family', href: '/family', icon: Users },
      { key: 'nav.settings', href: '/settings', icon: Settings },
    ],
  },
] as const

const NAV_SECTIONS_STORAGE_KEY = 'homey_nav_sections'

const DEFAULT_OPEN_SECTIONS: Record<string, boolean> = {
  overview: true,
  connect: true,
  plan: true,
  household: true,
}

function loadOpenSections(): Record<string, boolean> {
  if (typeof window === 'undefined') return { ...DEFAULT_OPEN_SECTIONS }
  try {
    const raw = localStorage.getItem(NAV_SECTIONS_STORAGE_KEY)
    if (raw) return { ...DEFAULT_OPEN_SECTIONS, ...(JSON.parse(raw) as Record<string, boolean>) }
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_OPEN_SECTIONS }
}

function saveOpenSections(next: Record<string, boolean>) {
  try {
    localStorage.setItem(NAV_SECTIONS_STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

function NavSection({
  id,
  label,
  open,
  onToggle,
  children,
}: {
  id: string
  label: string
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-transparent hover:border-border/30 transition-colors">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-left group"
        aria-expanded={open}
        aria-controls={`nav-section-${id}`}
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/75 group-hover:text-muted-foreground">
          {label}
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-muted-foreground/60 transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
      </button>
      <div
        id={`nav-section-${id}`}
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-0.5 pb-1.5 pt-0.5">{children}</div>
        </div>
      </div>
    </div>
  )
}

export function Sidebar() {
  const pathname = usePathname()
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members, setCurrentHousehold, setUserProfile } = useHouseholdStore()
  const { onlineCount } = usePresence()

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(DEFAULT_OPEN_SECTIONS)

  useEffect(() => {
    setOpenSections(loadOpenSections())
  }, [])

  useEffect(() => {
    for (const section of NAV_SECTIONS) {
      const hasActive = section.items.some(
        (item) => pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
      )
      if (hasActive) {
        setOpenSections((prev) => {
          if (prev[section.id]) return prev
          const next = { ...prev, [section.id]: true }
          saveOpenSections(next)
          return next
        })
      }
    }
  }, [pathname])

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

  const toggleSection = (id: string) => {
    setOpenSections((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      saveOpenSections(next)
      return next
    })
  }

  return (
    <aside className="hidden md:flex md:w-[272px] md:flex-col md:fixed md:inset-y-0 md:h-svh md:max-h-svh z-30 border-r border-border/50 bg-background/95 backdrop-blur-xl overflow-hidden">
      <div className="flex items-center gap-3 px-5 h-[3.75rem] border-b border-border/40 shrink-0">
        <div className="relative h-9 w-9 rounded-[10px] bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
          <Home className="h-4 w-4" strokeWidth={2.25} />
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-background" />
        </div>
        <div className="min-w-0">
          <span className="font-semibold text-[15px] tracking-tight text-foreground leading-none">Homey</span>
          <p className="text-[11px] text-muted-foreground mt-1">{t('nav.tagline')}</p>
        </div>
      </div>

      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="rounded-xl border border-border/50 bg-gradient-to-br from-secondary/80 to-secondary/30 p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/80 mb-0.5">
                {t('nav.household')}
              </p>
              <p className="text-sm font-semibold text-foreground truncate leading-snug">
                {currentHousehold?.name || t('nav.defaultHousehold')}
              </p>
            </div>
            <Badge variant="outline" className="text-[10px] px-2 py-0 shrink-0 capitalize border-border/60 bg-background/50">
              {getRoleLabelI18n(userProfile?.role, t)}
            </Badge>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex -space-x-2">
              {members.slice(0, 4).map((m) => (
                <UserAvatar
                  key={m.id}
                  userId={m.user_id}
                  name={m.full_name}
                  src={m.avatar_url}
                  className="h-7 w-7 ring-2 ring-background"
                  fallbackClassName="bg-indigo-600 text-white text-[9px] font-medium"
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-medium">{t('nav.membersOnline', { count: onlineCount, total: members.length })}</span>
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain sidebar-nav-scroll px-3 py-1 space-y-1">
        {NAV_SECTIONS.map((section) => (
          <NavSection
            key={section.id}
            id={section.id}
            label={t(section.labelKey)}
            open={openSections[section.id] ?? true}
            onToggle={() => toggleSection(section.id)}
          >
            {section.items.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={cn(
                    'group relative flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded-lg transition-all duration-200',
                    active
                      ? 'text-foreground bg-indigo-500/10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-indigo-500" />
                  )}
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-lg transition-colors shrink-0',
                      active
                        ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                        : 'bg-secondary/50 text-muted-foreground group-hover:bg-secondary group-hover:text-foreground'
                    )}
                  >
                    <item.icon className="h-4 w-4" strokeWidth={active ? 2.25 : 2} />
                  </span>
                  <span className="truncate">{t(item.key)}</span>
                </Link>
              )
            })}
          </NavSection>
        ))}
      </nav>

      <div className="p-3 border-t border-border/40 shrink-0">
        <div className="flex items-center gap-2 p-2 rounded-xl bg-secondary/30 border border-border/40">
          <Link href={`/profile/${userProfile?.user_id}`} className="flex items-center gap-2.5 flex-1 min-w-0">
            <UserAvatar
              userId={userProfile?.user_id}
              name={userProfile?.full_name}
              src={userProfile?.avatar_url}
              className="h-8 w-8 ring-2 ring-indigo-500/20 shrink-0"
              fallbackClassName="bg-indigo-600 text-white text-xs font-medium"
              showPresence={false}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate leading-tight">{userProfile?.full_name || 'Member'}</p>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-indigo-500/70 shrink-0" />
                {t('nav.viewProfile')}
              </p>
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
