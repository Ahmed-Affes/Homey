'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  User,
  LogOut,
  Settings,
  ChevronRight,
  Moon,
  Sun,
  Users,
  Bell,
  Shield,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { getRoleLabel } from '@/lib/roles'
import { useTranslation } from '@/components/providers/I18nProvider'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

interface UserMenuProps {
  /** When true, opens the mobile sheet instead of dropdown */
  mobileOpen?: boolean
  onMobileOpenChange?: (open: boolean) => void
  /** Trigger element for dropdown mode */
  trigger?: React.ReactNode
}

function MenuBody({
  onNavigate,
  className,
}: {
  onNavigate?: () => void
  className?: string
}) {
  const router = useRouter()
  const supabase = createClient()
  const { theme, setTheme } = useTheme()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, unreadCount, setCurrentHousehold, setUserProfile } = useHouseholdStore()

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

  const go = (path: string) => {
    onNavigate?.()
    router.push(path)
  }

  const navigateToProfile = async () => {
    try {
      let uId = userProfile?.user_id
      if (!uId) {
        const { data: { user } } = await supabase.auth.getUser()
        uId = user?.id
      }
      if (uId) go(`/profile/${uId}`)
      else {
        toast.error('Session expired. Please sign in again.')
        go('/login')
      }
    } catch {
      go('/login')
    }
  }

  const navItems = [
    { icon: User, label: t('menu.myProfile'), desc: t('menu.myProfileDesc'), onClick: navigateToProfile },
    { icon: Settings, label: t('nav.settings'), desc: t('menu.settingsDesc'), onClick: () => go('/settings') },
    { icon: Users, label: t('menu.familyInvites'), desc: t('menu.familyInvitesDesc'), onClick: () => go('/family') },
  ]

  return (
    <div className={cn('flex flex-col', className)}>
      {/* Profile hero */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent border border-border/60 p-4">
        <div className="flex items-start gap-3">
          <Avatar className="h-12 w-12 ring-2 ring-indigo-500/25 shrink-0">
            <AvatarImage src={userProfile?.avatar_url || ''} />
            <AvatarFallback className="bg-indigo-600 text-white text-sm font-medium">
              {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{userProfile?.full_name || t('common.user')}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge className="teal-badge text-[9px]">{getRoleLabel(userProfile?.role)}</Badge>
              {unreadCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] text-indigo-500 font-medium">
                  <Bell className="h-3 w-3" /> {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate mt-1.5">
              {currentHousehold?.name || 'No household yet'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick toggles */}
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="studio-panel p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="section-label mb-0.5">Theme</p>
            <div className="flex items-center gap-1.5 text-xs font-medium">
              {theme === 'dark' ? <Moon className="h-3.5 w-3.5 text-indigo-400" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
              <span className="capitalize truncate">{theme || 'system'}</span>
            </div>
          </div>
          <Switch
            checked={theme === 'dark'}
            onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
            aria-label="Toggle dark mode"
          />
        </div>
        <Link
          href="/settings"
          onClick={onNavigate}
          className="studio-panel p-3 flex items-center gap-2 hover:border-indigo-500/30 transition-colors"
        >
          <Shield className="h-4 w-4 text-indigo-500 shrink-0" />
          <div className="min-w-0">
            <p className="section-label mb-0.5">Security</p>
            <p className="text-xs font-medium truncate">Password & data</p>
          </div>
        </Link>
      </div>

      {/* Nav links */}
      <div className="mt-3 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-secondary/80 transition-colors text-left group"
          >
            <div className="h-9 w-9 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0 group-hover:bg-indigo-500/15 transition-colors">
              <item.icon className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{item.label}</p>
              <p className="text-[11px] text-muted-foreground truncate">{item.desc}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
        ))}
      </div>

      {/* Sign out */}
      <div className="mt-3 pt-3 border-t border-border">
        <Button
          variant="outline"
          onClick={handleSignOut}
          className="w-full rounded-xl gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20 h-10"
        >
          <LogOut className="h-4 w-4" /> {t('nav.signOut')}
        </Button>
      </div>
    </div>
  )
}

export function UserMenu({ mobileOpen, onMobileOpenChange, trigger }: UserMenuProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false)

  if (mobileOpen !== undefined) {
    return (
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-sm p-0 gap-0 border-border/60">
          <SheetHeader className="p-4 pb-0 border-b border-border/60">
            <SheetTitle className="text-base font-semibold">Account</SheetTitle>
          </SheetHeader>
          <div className="p-4 overflow-y-auto flex-1">
            <MenuBody onNavigate={() => onMobileOpenChange?.(false)} />
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
      <DropdownMenuTrigger nativeButton={false} render={<div className="inline-flex cursor-pointer" />}>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(calc(100vw-2rem),20rem)] p-3 rounded-xl border-border/60">
        <MenuBody onNavigate={() => setDropdownOpen(false)} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function UserMenuTrigger({
  onClick,
  className,
}: {
  onClick?: () => void
  className?: string
}) {
  const { userProfile } = useHouseholdStore()

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-secondary/60 border border-border/60 hover:border-indigo-500/30 transition-all',
        className
      )}
    >
      <Avatar className="h-7 w-7 ring-2 ring-indigo-500/20">
        <AvatarImage src={userProfile?.avatar_url || ''} />
        <AvatarFallback className="bg-indigo-600 text-white text-[10px] font-medium">
          {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
        </AvatarFallback>
      </Avatar>
      <div className="hidden sm:block text-left">
        <p className="text-xs font-medium text-foreground leading-none truncate max-w-[90px]">
          {userProfile?.full_name?.split(' ')[0] || 'User'}
        </p>
        <p className="text-[10px] text-muted-foreground mt-0.5">{getRoleLabel(userProfile?.role)}</p>
      </div>
    </button>
  )
}
