'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Home, Sparkles, Check, Star } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { createClient } from '@/lib/supabase/client'
import { motion } from 'framer-motion'

interface AuthLayoutProps {
  children: React.ReactNode
  title: string
  subtitle: string
}

const features = [
  'Real-time family chat & voice notes',
  'Chores with photo proof approvals',
  'Shared calendar & live checklists',
  'Free forever — no hidden fees',
]

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  const supabase = createClient()
  const [householdCount, setHouseholdCount] = useState<number | null>(null)

  useEffect(() => {
    async function loadStats() {
      try {
        const { count } = await supabase.from('households').select('*', { count: 'exact', head: true })
        if (count !== null) setHouseholdCount(count)
      } catch (err) {
        console.error(err)
      }
    }
    loadStats()
  }, [])

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row relative overflow-hidden">
      <div className="fixed inset-0 mesh-grid-bg pointer-events-none opacity-50" />

      {/* Left hero panel */}
      <div className="hidden lg:flex lg:w-1/2 p-10 xl:p-14 flex-col justify-between relative z-10 bg-zinc-950 text-white overflow-hidden">
        <div className="absolute inset-0 ambient-glow-bg opacity-60" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-violet-500/15 rounded-full blur-3xl translate-y-1/3 -translate-x-1/4" />

        <Link href="/" className="flex items-center gap-3 w-fit relative z-10">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Home className="h-4.5 w-4.5" />
          </div>
          <div>
            <span className="font-semibold text-lg">Homey</span>
            <p className="text-[10px] text-zinc-400 uppercase tracking-wider">Family OS</p>
          </div>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="my-auto py-8 space-y-6 max-w-lg relative z-10"
        >
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-indigo-300 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5" /> Free family platform
          </span>

          <h2 className="text-4xl xl:text-5xl font-semibold tracking-tight leading-[1.1]">
            Your family, in{' '}
            <span className="text-gradient">perfect sync.</span>
          </h2>

          <p className="text-zinc-400 text-sm xl:text-base leading-relaxed">
            Manage daily chores, photo proof approvals, shared calendars, shopping lists, and live chat — all in one private hub.
          </p>

          <ul className="space-y-3 pt-2">
            {features.map((feat, i) => (
              <motion.li
                key={feat}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.08, duration: 0.4 }}
                className="flex items-center gap-3 text-sm text-zinc-300"
              >
                <div className="h-5 w-5 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3 text-indigo-400" />
                </div>
                {feat}
              </motion.li>
            ))}
          </ul>
        </motion.div>

        <div className="pt-6 border-t border-white/10 flex items-center gap-3 relative z-10">
          <div className="flex -space-x-2">
            {[1, 2, 3, 4, 5].map((idx) => (
              <img key={idx} src={`https://i.pravatar.cc/32?img=${idx}`} alt="" className="h-8 w-8 rounded-full border-2 border-zinc-900 object-cover" />
            ))}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium">{householdCount ?? '—'} families</span>
              <span className="text-amber-400 text-xs flex"><Star className="h-3 w-3 fill-current" /><Star className="h-3 w-3 fill-current" /><Star className="h-3 w-3 fill-current" /><Star className="h-3 w-3 fill-current" /><Star className="h-3 w-3 fill-current" /></span>
            </div>
            <p className="text-[11px] text-zinc-500">already using Homey daily</p>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-8 lg:p-12 relative z-10 w-full max-w-md lg:max-w-lg mx-auto min-h-screen">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 lg:hidden">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white">
              <Home className="h-4 w-4" />
            </div>
            <span className="font-semibold text-lg">Homey</span>
          </Link>
          <div className="lg:ml-auto"><ThemeToggle /></div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full space-y-6 my-auto py-8"
        >
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </motion.div>

        <p className="text-center text-[11px] text-muted-foreground">
          Your data is private. We never sell your information.
        </p>
      </div>
    </div>
  )
}
