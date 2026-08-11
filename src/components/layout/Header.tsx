'use client'

import { useState } from 'react'
import {
  Bell,
  Plus,
  User,
  LogOut,
  Home,
  Key,
  ChevronDown,
  Moon,
  Sun,
  Settings,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function Header() {
  const router = useRouter()
  const supabase = createClient()
  const { theme, setTheme } = useTheme()
  const { currentHousehold, userProfile, unreadCount, setCurrentHousehold, setUserProfile } = useHouseholdStore()
  const [onlineStatus, setOnlineStatus] = useState(true)

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      setCurrentHousehold(null)
      setUserProfile(null)
      toast.success('Signed out successfully')
      window.location.href = '/login'
    } catch {
      window.location.href = '/login'
    }
  }

  const navigateToProfile = async () => {
    try {
      let uId = userProfile?.user_id
      if (!uId) {
        const { data: { user } } = await supabase.auth.getUser()
        uId = user?.id
      }
      if (uId) router.push(`/profile/${uId}`)
      else {
        toast.error('Session expired. Please sign in again.')
        router.push('/login')
      }
    } catch {
      router.push('/login')
    }
  }

  return (
    <header className="sticky top-0 z-20 h-[4.5rem] glass-panel border-b border-border/60 px-4 md:px-6 flex items-center justify-between">
      {/* Mobile brand / Desktop title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="md:hidden flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <Home className="h-4 w-4" />
          </div>
          <span className="font-semibold text-lg text-foreground">Homey</span>
        </div>
        <div className="hidden md:block min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-foreground truncate">
            {currentHousehold?.name || 'Welcome to Homey'}
          </h1>
          {currentHousehold?.invite_code && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
              <Key className="h-3 w-3" />
              <span className="font-mono text-indigo-500 dark:text-indigo-400">{currentHousehold.invite_code}</span>
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link href="/family">
          <Button variant="outline" size="sm" className="hidden sm:flex h-9 rounded-lg gap-1.5 text-xs font-medium border-border/80">
            <Plus className="h-3.5 w-3.5 text-indigo-500" /> Invite
          </Button>
        </Link>

        <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground">
          <Bell className="h-4.5 w-4.5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 h-4 min-w-4 px-0.5 rounded-full bg-indigo-500 text-[10px] font-semibold text-white flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger>
            <div className="flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-secondary/60 border border-border/60 hover:border-indigo-500/30 transition-all cursor-pointer">
              <div className="relative">
                <Avatar className="h-7 w-7 ring-2 ring-indigo-500/20">
                  <AvatarImage src={userProfile?.avatar_url || ''} />
                  <AvatarFallback className="bg-indigo-600 text-white text-[10px] font-medium">
                    {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                  </AvatarFallback>
                </Avatar>
                <div className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-background ${onlineStatus ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-medium text-foreground leading-none truncate max-w-[90px]">
                  {userProfile?.full_name?.split(' ')[0] || 'User'}
                </p>
                <p className="text-[10px] text-muted-foreground capitalize mt-0.5">{userProfile?.role || 'Member'}</p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden sm:block" />
            </div>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-72 p-3 rounded-xl">
            <div className="flex items-center gap-3 pb-3 mb-1 border-b border-border">
              <Avatar className="h-10 w-10 ring-2 ring-indigo-500/20">
                <AvatarImage src={userProfile?.avatar_url || ''} />
                <AvatarFallback className="bg-indigo-600 text-white text-sm font-medium">
                  {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{userProfile?.full_name || 'User'}</p>
                  <Badge className="teal-badge text-[9px] capitalize">{userProfile?.role || 'Member'}</Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate">{currentHousehold?.name || 'No household'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-2">
              <button
                type="button"
                onClick={() => setOnlineStatus((p) => !p)}
                className="p-2.5 rounded-lg bg-secondary/60 border border-border/60 text-left hover:border-indigo-500/30 transition-colors"
              >
                <p className="section-label mb-1">Status</p>
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <div className={`h-2 w-2 rounded-full ${onlineStatus ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
                  {onlineStatus ? 'Online' : 'Away'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2.5 rounded-lg bg-secondary/60 border border-border/60 text-left hover:border-indigo-500/30 transition-colors"
              >
                <p className="section-label mb-1">Theme</p>
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  {theme === 'dark' ? <Moon className="h-3.5 w-3.5 text-indigo-400" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
                  <span className="capitalize">{theme || 'Dark'}</span>
                </div>
              </button>
            </div>

            <DropdownMenuSeparator />

            <DropdownMenuItem onClick={navigateToProfile} className="rounded-lg cursor-pointer">
              <User className="h-4 w-4 mr-2 text-indigo-500" /> My Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/settings')} className="rounded-lg cursor-pointer">
              <Settings className="h-4 w-4 mr-2 text-indigo-500" /> Settings
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem onClick={handleSignOut} className="rounded-lg cursor-pointer text-destructive focus:text-destructive">
              <LogOut className="h-4 w-4 mr-2" /> Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
