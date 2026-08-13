'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, MessageSquare, CheckSquare, Calendar, ChefHat, Users, BookHeart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { motion } from 'framer-motion'
import { useTranslation } from '@/components/providers/I18nProvider'

const NAV_KEYS = [
  { key: 'navShort.dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'navShort.tasks', href: '/tasks', icon: CheckSquare },
  { key: 'navShort.calendar', href: '/calendar', icon: Calendar },
  { key: 'navShort.meals', href: '/meals', icon: ChefHat },
  { key: 'navShort.memories', href: '/memories', icon: BookHeart },
  { key: 'navShort.chat', href: '/chat', icon: MessageSquare },
  { key: 'navShort.family', href: '/family', icon: Users },
] as const

export function BottomNav() {
  const pathname = usePathname()
  const { t } = useTranslation()

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none">
      <div className="glass-panel rounded-2xl border border-border/60 shadow-lg shadow-black/10 pointer-events-auto mx-auto max-w-lg w-full">
        <div className="flex items-stretch justify-between gap-0.5 px-0.5 py-1 overflow-x-auto scrollbar-none">
          {NAV_KEYS.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
            const label = t(item.key)
            return (
              <Link
                key={item.key}
                href={item.href}
                className="relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-w-[3rem] flex-1 shrink-0"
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
                    'text-[8px] font-medium relative z-10 transition-colors truncate max-w-[3.25rem] text-center leading-tight',
                    isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-muted-foreground'
                  )}
                >
                  {label}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
