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
  Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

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
  const router = useRouter()
  const supabase = createClient()
  const { currentHousehold, userProfile, setCurrentHousehold, setUserProfile } = useHouseholdStore()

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

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-30 bg-white/70 dark:bg-slate-900/70 backdrop-blur-2xl border-r border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-slate-100 shadow-2xl transition-colors">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-6 h-20 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-teal-500/20 shrink-0">
          <Home className="h-5 w-5" />
        </div>
        <div className="flex flex-col">
          <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white leading-none">
            Homey
          </span>
          <span className="text-[9px] uppercase font-black tracking-widest text-teal-600 dark:text-teal-400 mt-1">
            Studio Family OS
          </span>
        </div>
      </div>

      {/* Active Household Banner */}
      <div className="px-4 py-3 mx-3 my-4 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between shadow-sm">
        <div className="flex flex-col truncate">
          <span className="text-[9px] uppercase font-extrabold text-slate-500 dark:text-slate-400 tracking-wider">Household</span>
          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
            {currentHousehold?.name || 'My Family'}
          </span>
        </div>
        <Badge className="teal-badge text-[9px] uppercase px-2.5 py-0.5 font-extrabold shrink-0">
          {userProfile?.role || 'Member'}
        </Badge>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto py-2">
        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'group flex items-center gap-3 px-4 py-2.5 text-xs font-extrabold rounded-2xl transition-all duration-200',
                isActive
                  ? 'teal-btn-primary text-white shadow-md shadow-teal-600/25 scale-[1.02]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
              )}
            >
              <item.icon
                className={cn(
                  'h-4 w-4 transition-transform duration-200 group-hover:scale-110 shrink-0',
                  isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400'
                )}
              />
              <span className="truncate">{item.name}</span>
            </Link>
          )
        })}
      </nav>

      {/* User Footer Profile */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <Link
          href={`/profile/${userProfile?.user_id}`}
          className="flex items-center gap-2.5 flex-1 p-1.5 rounded-2xl hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-all truncate group"
        >
          <Avatar className="h-9 w-9 ring-2 ring-teal-500/30 shrink-0">
            <AvatarImage src={userProfile?.avatar_url || ''} />
            <AvatarFallback className="bg-teal-600 text-white font-extrabold text-xs">
              {userProfile?.full_name?.slice(0, 2).toUpperCase() || 'ME'}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col truncate">
            <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate group-hover:text-teal-600 dark:group-hover:text-teal-300">
              {userProfile?.full_name || 'Family Member'}
            </span>
            <span className="text-[10px] text-teal-600 dark:text-teal-400 font-extrabold capitalize">
              View Profile
            </span>
          </div>
        </Link>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleSignOut}
          className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl shrink-0"
          title="Sign Out"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </aside>
  )
}
