'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, MessageSquare, CheckSquare, Calendar, ListTodo, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { motion } from 'framer-motion'

const navItems = [
  { name: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Tasks', href: '/tasks', icon: CheckSquare },
  { name: 'Calendar', href: '/calendar', icon: Calendar },
  { name: 'Lists', href: '/lists', icon: ListTodo },
  { name: 'Chat', href: '/chat', icon: MessageSquare },
  { name: 'Family', href: '/family', icon: Users },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none">
      <div className="glass-panel rounded-2xl border border-border/60 shadow-lg shadow-black/10 pointer-events-auto mx-auto max-w-lg w-full">
        <div className="flex items-stretch justify-between px-0.5 py-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
            return (
              <Link
                key={item.name}
                href={item.href}
                className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 px-0.5 min-w-0"
              >
                {isActive && (
                  <motion.div
                    layoutId="bottom-nav-active"
                    className="absolute inset-1 rounded-xl bg-indigo-500/10"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <item.icon
                  className={cn(
                    'h-[1.125rem] w-[1.125rem] relative z-10 transition-colors shrink-0',
                    isActive ? 'text-indigo-500 dark:text-indigo-400' : 'text-muted-foreground'
                  )}
                />
                <span
                  className={cn(
                    'text-[9px] font-medium relative z-10 transition-colors truncate max-w-full',
                    isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-muted-foreground'
                  )}
                >
                  {item.name}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
