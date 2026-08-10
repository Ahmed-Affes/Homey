'use client'

import { Bell, Plus, User, LogOut, Home, Key, Shield, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ThemeToggle } from '@/components/ThemeToggle'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function Header() {
  const router = useRouter()
  const supabase = createClient()
  const { currentHousehold, userProfile, unreadCount, setCurrentHousehold, setUserProfile } = useHouseholdStore()

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      setCurrentHousehold(null)
      setUserProfile(null)
      toast.success('Signed out successfully')
      window.location.href = '/login'
    } catch (err) {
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

      if (uId) {
        router.push(`/profile/${uId}`)
      } else {
        toast.error('Session expired. Please sign in again.')
        router.push('/login')
      }
    } catch (err) {
      router.push('/login')
    }
  }

  return (
    <header className="sticky top-0 z-20 h-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 px-4 md:px-8 flex items-center justify-between transition-colors">
      {/* Mobile Title / Desktop Info */}
      <div className="flex items-center gap-3">
        <div className="md:hidden flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/20">
            <Home className="h-5 w-5" />
          </div>
          <span className="font-extrabold text-xl text-slate-900 dark:text-white">Homey</span>
        </div>
        <div className="hidden md:flex items-center gap-3">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
            {currentHousehold?.name ? currentHousehold.name : 'Welcome to Homey'}
          </h1>
          {currentHousehold?.invite_code && (
            <Badge variant="outline" className="text-xs teal-badge font-mono px-3 py-1 gap-1.5">
              <Key className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" /> Code: {currentHousehold.invite_code}
            </Badge>
          )}
        </div>
      </div>

      {/* Right Actions Header */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Invite Member Quick Action */}
        <Link href="/family">
          <Button variant="outline" size="sm" className="hidden sm:flex border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 font-bold rounded-xl gap-1.5 text-xs">
            <Plus className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Invite Member
          </Button>
        </Link>

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl h-10 w-10">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full bg-teal-600 text-[10px] font-bold text-white flex items-center justify-center animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>

        {/* Mobile Quick Sign Out Icon */}
        <Button
          variant="ghost"
          size="icon"
          onClick={handleSignOut}
          className="md:hidden h-10 w-10 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl shrink-0"
          title="Sign Out"
        >
          <LogOut className="h-5 w-5" />
        </Button>

        {/* User Profile Dropdown Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <div className="relative h-10 w-10 rounded-full ring-2 ring-teal-500/30 hover:ring-teal-500/60 transition-all cursor-pointer">
              <Avatar className="h-10 w-10">
                <AvatarImage src={userProfile?.avatar_url || ''} />
                <AvatarFallback className="bg-teal-600 text-white font-bold text-xs">
                  {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                </AvatarFallback>
              </Avatar>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 p-2 z-50 rounded-2xl shadow-xl">
            <DropdownMenuLabel className="font-normal p-2">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">{userProfile?.full_name || 'User'}</p>
                <p className="text-xs text-teal-600 dark:text-teal-400 font-bold capitalize">Role: {userProfile?.role || 'Member'}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-800" />
            <DropdownMenuItem onClick={navigateToProfile} className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold rounded-xl">
              <User className="mr-2 h-4 w-4 text-teal-600 dark:text-teal-400" /> My Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/settings')} className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold rounded-xl">
              <Shield className="mr-2 h-4 w-4 text-teal-600 dark:text-teal-400" /> Account Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/settings/household')} className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold rounded-xl">
              <Home className="mr-2 h-4 w-4 text-teal-600 dark:text-teal-400" /> Household Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-800" />
            <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold rounded-xl">
              <LogOut className="mr-2 h-4 w-4" /> Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
