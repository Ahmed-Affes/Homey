'use client'

import { Bell, Plus, User, LogOut, Home, Key, Shield } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
  const { currentHousehold, userProfile, unreadCount } = useHouseholdStore()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="sticky top-0 z-20 h-16 bg-slate-900/85 backdrop-blur-md border-b border-slate-800/80 px-4 md:px-8 flex items-center justify-between shadow-sm">
      {/* Mobile Title / Desktop Info */}
      <div className="flex items-center gap-3">
        <div className="md:hidden flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white">
            <Home className="h-4 w-4" />
          </div>
          <span className="font-bold text-lg text-white">Homey</span>
        </div>
        <div className="hidden md:flex items-center gap-2">
          <h1 className="text-lg font-bold text-slate-100">
            {currentHousehold?.name ? currentHousehold.name : 'Welcome to Homey'}
          </h1>
          {currentHousehold?.invite_code && (
            <Badge variant="outline" className="text-xs bg-slate-800/80 border-slate-700 text-slate-300 gap-1 font-mono">
              <Key className="h-3 w-3 text-indigo-400" /> Code: {currentHousehold.invite_code}
            </Badge>
          )}
        </div>
      </div>

      {/* Right Actions Header */}
      <div className="flex items-center gap-3">
        {/* Invite Code Quick Link */}
        <Link href="/settings/household">
          <Button variant="outline" size="sm" className="hidden sm:flex border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-800">
            <Plus className="h-4 w-4 mr-1 text-indigo-400" /> Invite Member
          </Button>
        </Link>

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-xl">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-[10px] font-bold text-white flex items-center justify-center animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>

        {/* User Profile Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <div className="relative h-9 w-9 rounded-full ring-2 ring-indigo-500/20 hover:ring-indigo-500/50 transition-all cursor-pointer">
              <Avatar className="h-9 w-9">
                <AvatarImage src={userProfile?.avatar_url || ''} />
                <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                  {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
                </AvatarFallback>
              </Avatar>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-slate-900 border-slate-800 text-slate-200">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-semibold leading-none text-white">{userProfile?.full_name || 'User'}</p>
                <p className="text-xs leading-none text-indigo-400 font-medium capitalize">Role: {userProfile?.role || 'Member'}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-slate-800" />
            <DropdownMenuItem onClick={() => router.push('/settings')} className="cursor-pointer focus:bg-slate-800 text-slate-300">
              <User className="mr-2 h-4 w-4 text-indigo-400" /> Profile Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/settings/household')} className="cursor-pointer focus:bg-slate-800 text-slate-300">
              <Shield className="mr-2 h-4 w-4 text-purple-400" /> Household Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-slate-800" />
            <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer focus:bg-rose-950/50 text-rose-400">
              <LogOut className="mr-2 h-4 w-4" /> Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
