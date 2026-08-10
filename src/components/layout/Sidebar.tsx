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
  UserCheck,
  Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Family Chat', href: '/chat', icon: MessageSquare },
  { name: 'Tasks & Chores', href: '/tasks', icon: CheckSquare },
  { name: 'Shared Calendar', href: '/calendar', icon: Calendar },
  { name: 'Shared Lists', href: '/lists', icon: ListTodo },
  { name: 'Family Members', href: '/family', icon: Users },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const { currentHousehold, userProfile } = useHouseholdStore()

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-30 bg-slate-900 border-r border-slate-800 text-slate-100 shadow-xl">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-800/80 bg-slate-950/40">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
          <Home className="h-5 w-5 text-white" />
        </div>
        <div className="flex flex-col">
          <span className="font-extrabold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-indigo-200">
            Homey
          </span>
          <span className="text-[10px] uppercase font-semibold tracking-wider text-indigo-400">
            Family Operating System
          </span>
        </div>
      </div>

      {/* Active Household Banner */}
      <div className="px-4 py-3 mx-3 my-3 rounded-xl bg-slate-800/60 border border-slate-700/50 flex items-center justify-between">
        <div className="flex flex-col truncate">
          <span className="text-xs font-medium text-slate-400">Active Household</span>
          <span className="text-sm font-semibold text-white truncate">
            {currentHousehold?.name || 'My Family'}
          </span>
        </div>
        <Badge variant="outline" className="border-indigo-500/40 text-indigo-300 text-[10px] uppercase px-2 py-0.5">
          {userProfile?.role || 'Member'}
        </Badge>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto py-2">
        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'group flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition-all duration-200',
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
              )}
            >
              <item.icon
                className={cn(
                  'h-5 w-5 transition-transform duration-200 group-hover:scale-110',
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-400'
                )}
              />
              <span>{item.name}</span>
            </Link>
          )
        })}
      </nav>

      {/* User Footer Profile */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex items-center gap-3">
        <Avatar className="h-9 w-9 ring-2 ring-indigo-500/30">
          <AvatarImage src={userProfile?.avatar_url || ''} />
          <AvatarFallback className="bg-indigo-600 text-white font-semibold text-xs">
            {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col truncate">
          <span className="text-sm font-medium text-slate-200 truncate">
            {userProfile?.full_name || 'Family Member'}
          </span>
          <span className="text-xs text-indigo-400 font-medium capitalize">
            {userProfile?.role || 'Member'}
          </span>
        </div>
      </div>
    </aside>
  )
}
