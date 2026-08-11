'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Home, Sparkles, Check, Star, Shield } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { createClient } from '@/lib/supabase/client'

interface AuthLayoutProps {
  children: React.ReactNode
  title: string
  subtitle: string
}

const features = [
  'Chores with photo proof',
  'Live family chat',
  'Shared calendar & lists',
  'Free forever',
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
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden flex flex-col">
      <div className="fixed inset-0 mesh-grid-bg pointer-events-none opacity-40" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-0 right-0 w-[500px] h-[500px] bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

      <header className="relative z-10 flex items-center justify-between px-6 py-4 max-w-lg mx-auto w-full">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <Home className="h-4 w-4" />
          </div>
          <span className="font-semibold text-lg">Homey</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-10 w-full max-w-lg mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full space-y-6"
        >
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full teal-badge text-[11px] font-medium">
              <Sparkles className="h-3 w-3" /> Family OS
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {children}

          <div className="grid grid-cols-2 gap-2 pt-2">
            {features.map((feat, i) => (
              <motion.div
                key={feat}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                className="flex items-center gap-2 p-2.5 rounded-lg bg-secondary/50 text-[11px] text-muted-foreground"
              >
                <Check className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                {feat}
              </motion.div>
            ))}
          </div>

          {householdCount !== null && householdCount > 0 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <div className="flex -space-x-2">
                {[1, 2, 3, 4].map((idx) => (
                  <img key={idx} src={`https://i.pravatar.cc/32?img=${idx}`} alt="" className="h-7 w-7 rounded-full border-2 border-background object-cover" />
                ))}
              </div>
              <div className="text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">{householdCount} families</span>
                {' · '}
                <span className="text-amber-500 inline-flex gap-0.5"><Star className="h-3 w-3 fill-current inline" /> 4.9</span>
              </div>
            </div>
          )}
        </motion.div>
      </main>

      <footer className="relative z-10 pb-6 text-center px-6">
        <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1.5">
          <Shield className="h-3 w-3" /> Your data stays private — we never sell it.
        </p>
      </footer>
    </div>
  )
}
