'use client'

import { useState } from 'react'
import {
  Bell,
  Plus,
  User,
  LogOut,
  Home,
  Key,
  Shield,
  Sparkles,
  ChevronDown,
  Moon,
  Sun,
  Settings,
  Users,
  CheckCircle2,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useTheme } from 'next-themes'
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
    <header className="sticky top-0 z-20 h-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border-b border-slate-200/80 dark:border-slate-800/80 px-4 md:px-8 flex items-center justify-between transition-colors shadow-sm">
      {/* Mobile Title / Desktop Household Branding */}
      <div className="flex items-center gap-3">
        <div className="md:hidden flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
            <Home className="h-5 w-5" />
          </div>
          <span className="font-extrabold text-xl text-slate-900 dark:text-white">Homey</span>
        </div>
        <div className="hidden md:flex items-center gap-3">
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
            {currentHousehold?.name ? currentHousehold.name : 'Welcome to Homey'}
          </h1>
          {currentHousehold?.invite_code && (
            <Badge variant="outline" className="text-xs teal-badge font-mono px-3 py-1 gap-1.5 rounded-full font-bold">
              <Key className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" /> Code: {currentHousehold.invite_code}
            </Badge>
          )}
        </div>
      </div>

      {/* Right Actions Header */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick Invite Member */}
        <Link href="/family">
          <Button variant="outline" size="sm" className="hidden sm:flex border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-extrabold rounded-2xl gap-1.5 text-xs shadow-sm">
            <Plus className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Invite Member
          </Button>
        </Link>

        {/* Notifications Icon Button */}
        <Button variant="ghost" size="icon" className="relative text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl h-10 w-10">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full bg-teal-600 text-[10px] font-extrabold text-white flex items-center justify-center animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>

        {/* User Profile Pill Dropdown (Screenshot-inspired Studio Design) */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <div className="flex items-center gap-2.5 p-1.5 pr-3 rounded-2xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 hover:border-teal-500/50 transition-all cursor-pointer group shadow-sm">
              <div className="relative">
                <Avatar className="h-8 w-8 ring-2 ring-teal-500/40">
                  <AvatarImage src={userProfile?.avatar_url || ''} />
                  <AvatarFallback className="bg-teal-600 text-white font-black text-[11px]">
                    {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                  </AvatarFallback>
                </Avatar>
                <div className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${onlineStatus ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              </div>

              <div className="hidden sm:flex flex-col text-left leading-none">
                <span className="text-xs font-black text-slate-900 dark:text-white truncate max-w-[100px]">
                  {userProfile?.full_name?.split(' ')[0] || 'User'}
                </span>
                <span className="text-[9px] font-black uppercase text-teal-600 dark:text-teal-400 mt-0.5 tracking-wider">
                  {userProfile?.role || 'Member'}
                </span>
              </div>

              <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors" />
            </div>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-72 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 p-3 z-50 rounded-3xl shadow-2xl space-y-2">
            {/* Header User Card */}
            <div className="flex items-center gap-3 p-2 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
              <Avatar className="h-12 w-12 ring-2 ring-teal-500/30">
                <AvatarImage src={userProfile?.avatar_url || ''} />
                <AvatarFallback className="bg-teal-600 text-white font-extrabold text-sm">
                  {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col overflow-hidden">
                <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {userProfile?.full_name || 'User'}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {userProfile?.user_id?.slice(0, 16)}...
                </span>
                <Badge className="teal-badge text-[9px] uppercase font-black px-2 py-0.2 mt-1 w-fit">
                  {userProfile?.role || 'Member'}
                </Badge>
              </div>
            </div>

            {/* Active Household Info */}
            {currentHousehold && (
              <div className="p-2.5 bg-teal-500/10 dark:bg-teal-950/40 border border-teal-500/30 rounded-2xl flex items-center justify-between text-xs">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-black text-teal-600 dark:text-teal-400">ACTIVE HOUSEHOLD</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{currentHousehold.name}</span>
                </div>
                <span className="font-mono text-[10px] font-extrabold text-teal-600 dark:text-teal-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-teal-500/20">
                  {currentHousehold.invite_code}
                </span>
              </div>
            )}

            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-800" />

            {/* Online Status Toggle */}
            <div className="flex items-center justify-between p-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-2">
                <div className={`h-2.5 w-2.5 rounded-full ${onlineStatus ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                Status: {onlineStatus ? 'Online' : 'Away'}
              </span>
              <button
                type="button"
                onClick={() => setOnlineStatus((prev) => !prev)}
                className={`w-9 h-5 flex items-center rounded-full p-1 cursor-pointer transition-colors ${onlineStatus ? 'bg-emerald-500' : 'bg-slate-400'}`}
              >
                <div className={`bg-white w-3.5 h-3.5 rounded-full shadow-md transform transition-transform ${onlineStatus ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Dark Mode Toggle */}
            <div className="flex items-center justify-between p-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-2">
                {theme === 'dark' ? <Moon className="h-4 w-4 text-teal-400" /> : <Sun className="h-4 w-4 text-amber-500" />}
                Theme: {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className={`w-9 h-5 flex items-center rounded-full p-1 cursor-pointer transition-colors ${theme === 'dark' ? 'bg-teal-600' : 'bg-slate-300'}`}
              >
                <div className={`bg-white w-3.5 h-3.5 rounded-full shadow-md transform transition-transform ${theme === 'dark' ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-800" />

            {/* Links */}
            <DropdownMenuItem onClick={navigateToProfile} className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-2xl p-2">
              <User className="mr-2.5 h-4 w-4 text-teal-600 dark:text-teal-400" /> View Profile
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => router.push('/settings/household')} className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-2xl p-2">
              <Users className="mr-2.5 h-4 w-4 text-teal-600 dark:text-teal-400" /> Household Roster
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => router.push('/settings')} className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-2xl p-2">
              <Settings className="mr-2.5 h-4 w-4 text-teal-600 dark:text-teal-400" /> Settings
            </DropdownMenuItem>

            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-800" />

            <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold rounded-2xl p-2">
              <LogOut className="mr-2.5 h-4 w-4" /> Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
