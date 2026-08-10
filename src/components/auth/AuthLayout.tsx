'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Home, Sparkles, CheckSquare, MessageSquare, Calendar, ShieldCheck, Heart, Check, Star } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { createClient } from '@/lib/supabase/client'

interface AuthLayoutProps {
  children: React.ReactNode
  title: string
  subtitle: string
}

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row relative overflow-hidden transition-colors">
      {/* Left Side: Visual Hero Showcase (50% width desktop, hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 p-10 xl:p-14 flex-col justify-between relative z-10 bg-gradient-to-br from-teal-900 via-slate-900 to-teal-950 text-white border-r border-teal-800/40 shadow-2xl">
        {/* Brand Header */}
        <Link href="/" className="flex items-center gap-3 w-fit">
          <div className="h-10 w-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/30">
            <Home className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-2xl tracking-tight text-white">
              Homey
            </span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-teal-300">
              Family OS
            </span>
          </div>
        </Link>

        {/* Hero Copy & Feature List */}
        <div className="my-auto py-8 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-950/80 border border-teal-500/40 text-teal-300 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-teal-400 animate-pulse" /> 100% Free Family Platform
          </div>

          <h2 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight text-white">
            Your family, in{' '}
            <span className="text-teal-300">
              perfect sync.
            </span>
          </h2>

          <p className="text-slate-300 text-sm xl:text-base leading-relaxed font-normal">
            Join families everywhere managing daily chores, photo proof approvals, shared calendars, shopping lists, and live channels — all in one private hub.
          </p>

          {/* Feature List Items */}
          <div className="space-y-3 pt-2">
            {[
              'Real-time family group chat & voice notes',
              'Chores & tasks with photo proof approvals',
              'Shared calendar & live grocery checklists',
              '100% free forever — no hidden fees',
            ].map((feat) => (
              <div key={feat} className="flex items-center gap-3 text-xs font-semibold text-slate-200">
                <div className="h-5 w-5 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center shrink-0 border border-teal-500/40">
                  <Check className="h-3.5 w-3.5" />
                </div>
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Real Social Proof at Bottom of Left Panel */}
        <div className="pt-6 border-t border-teal-800/40 flex items-center gap-3">
          <div className="flex -space-x-2 shrink-0">
            {[1, 2, 3, 4, 5].map((idx) => (
              <img
                key={idx}
                src={`https://i.pravatar.cc/32?img=${idx}`}
                alt="Family avatar"
                className="h-8 w-8 rounded-full border-2 border-slate-900 object-cover"
              />
            ))}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold text-white">
                {householdCount !== null ? `${householdCount}` : '—'} Families
              </span>
              <span className="text-amber-400 text-xs">★★★★★</span>
            </div>
            <span className="text-[11px] text-teal-200 font-medium">already using Homey daily</span>
          </div>
        </div>
      </div>

      {/* Right Side: Auth Form Container */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-8 lg:p-12 relative z-10 w-full max-w-xl mx-auto min-h-screen">
        {/* Top Header Controls */}
        <div className="flex items-center justify-between w-full">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md">
              <Home className="h-4.5 w-4.5" />
            </div>
            <span className="font-extrabold text-xl text-slate-900 dark:text-white">Homey</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="w-full space-y-6 my-auto py-8">
          <div className="text-center space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">{title}</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">{subtitle}</p>
          </div>
          {children}
        </div>

        {/* Bottom Note */}
        <div className="text-center text-[11px] text-slate-400 dark:text-slate-500 font-medium">
          🔒 Your data is private. We never sell your information.
        </div>
      </div>
    </div>
  )
}
