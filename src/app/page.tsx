'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  Home,
  MessageSquare,
  CheckSquare,
  Calendar,
  ListTodo,
  ShieldCheck,
  Zap,
  Sparkles,
  ArrowRight,
  HeartHandshake,
  Star,
  Users,
  Award,
  Check,
  Clock,
  ChevronRight,
  Layers,
  Smartphone,
  Loader2,
  Lock,
} from 'lucide-react'

export default function LandingPage() {
  const supabase = createClient()

  // Real Supabase Stats State
  const [stats, setStats] = useState<{
    families: number | null
    members: number | null
    choresCompleted: number | null
    listsCount: number | null
  }>({
    families: null,
    members: null,
    choresCompleted: null,
    listsCount: null,
  })
  const [loadingStats, setLoadingStats] = useState(true)

  useEffect(() => {
    async function fetchRealStats() {
      try {
        const [
          { count: familiesCount },
          { count: membersCount },
          { count: choresCount },
          { count: listsCount },
        ] = await Promise.all([
          supabase.from('households').select('*', { count: 'exact', head: true }),
          supabase.from('profiles').select('*', { count: 'exact', head: true }),
          supabase.from('tasks').select('*', { count: 'exact', head: true }).in('status', ['completed', 'approved']),
          supabase.from('lists').select('*', { count: 'exact', head: true }),
        ])

        setStats({
          families: familiesCount !== null ? familiesCount : 0,
          members: membersCount !== null ? membersCount : 0,
          choresCompleted: choresCount !== null ? choresCount : 0,
          listsCount: listsCount !== null ? listsCount : 0,
        })
      } catch (err) {
        console.error('Error loading real database stats:', err)
      } finally {
        setLoadingStats(false)
      }
    }

    fetchRealStats()
  }, [])

  const formatStatNumber = (num: number | null) => {
    if (num === null) return '—'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toLocaleString()
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300 relative overflow-hidden">
      {/* Structural Grid Lines */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f015_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f015_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#1e293b30_1px,transparent_1px),linear-gradient(to_bottom,#1e293b30_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      {/* Header Navigation */}
      <header className="container mx-auto px-4 sm:px-6 h-20 flex items-center justify-between relative z-20 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/20 shrink-0">
            <Home className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
              Homey
            </span>
            <span className="text-[9px] uppercase font-bold tracking-widest text-teal-600 dark:text-teal-400">
              Family OS
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <ThemeToggle />
          <Link href="/login">
            <Button variant="ghost" className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 rounded-xl text-xs sm:text-sm px-3 sm:px-5 font-semibold">
              Sign In
            </Button>
          </Link>
          <Link href="/register">
            <Button className="teal-btn-primary px-4 sm:px-6 h-10 text-xs sm:text-sm font-bold rounded-xl gap-1.5">
              Get Started <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-20 text-center max-w-4xl relative z-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full teal-badge text-[11px] sm:text-xs font-bold uppercase tracking-wider mb-8">
          <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0" /> Tactile & Real-Time Household OS
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white mb-6">
          Bring your family together in{' '}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-teal-600 via-teal-500 to-indigo-600 dark:from-teal-400 dark:via-teal-300 dark:to-indigo-400">
            one digital hub
          </span>
        </h1>

        <p className="text-base sm:text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed font-normal px-2">
          Manage chores with photo proof, coordinate shared family calendars, chat in real time, check off groceries together, and earn household reward points — 100% free.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 w-full max-w-md mx-auto sm:max-w-none mb-10">
          <Link href="/register" className="w-full sm:w-auto">
            <Button size="lg" className="w-full sm:w-auto teal-btn-primary h-13 px-8 text-base font-bold rounded-xl gap-2">
              Create Your Family Hub <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
          <Link href="/login" className="w-full sm:w-auto">
            <Button size="lg" variant="outline" className="w-full sm:w-auto h-13 px-8 text-base font-bold text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
              Join with Code
            </Button>
          </Link>
        </div>

        {/* Real Social Proof Badge */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-16">
          <div className="flex -space-x-2 shrink-0">
            {[1, 2, 3, 4, 5].map((idx) => (
              <img
                key={idx}
                src={`https://i.pravatar.cc/40?img=${idx}`}
                alt="User avatar"
                className="h-9 w-9 rounded-full border-2 border-white dark:border-slate-900 object-cover shadow-sm"
              />
            ))}
          </div>
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            <span className="font-extrabold text-slate-900 dark:text-white">
              {loadingStats ? '...' : `${formatStatNumber(stats.families)} families`}
            </span>
            <span>already using Homey</span>
            <span className="text-amber-500 font-bold ml-1">★★★★★</span>
            <span className="text-slate-400 dark:text-slate-500 font-mono">(4.9/5)</span>
          </div>
        </div>

        {/* Clean Flat UI Product Mockup */}
        <div className="linear-card p-4 sm:p-6 text-left max-w-5xl mx-auto border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl relative overflow-hidden">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-rose-500/80" />
              <div className="h-3 w-3 rounded-full bg-amber-500/80" />
              <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-2 font-mono">homey.app/dashboard</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800">
                Live Household Sync
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Chores & Tasks</span>
                <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 bg-teal-100 dark:bg-teal-950 px-2 py-0.5 rounded-md">+15 pts</span>
              </div>
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Take out trash & recycling</span>
                  <Check className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Clean kitchen counters</span>
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Family Leaderboard</span>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-amber-500">#1</span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Alex Morgan</span>
                  </div>
                  <span className="text-xs font-extrabold text-teal-600 dark:text-teal-400">140 pts</span>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">#2</span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Sam Morgan</span>
                  </div>
                  <span className="text-xs font-extrabold text-slate-500">95 pts</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Weekly Groceries</span>
                <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400">75%</span>
              </div>
              <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-teal-600 w-3/4 rounded-full" />
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 line-through opacity-60">Organic Whole Milk (2L)</span>
                <Check className="h-4 w-4 text-emerald-500" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Stats Banner (4 Live Database Counters) */}
      <section className="container mx-auto px-4 sm:px-6 py-12 max-w-6xl relative z-10">
        <div className="linear-card p-6 sm:p-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="space-y-1 p-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-teal-600" />
            ) : (
              <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.families)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Registered Families</span>
          </div>

          <div className="space-y-1 p-2 pt-4 sm:pt-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-teal-600" />
            ) : (
              <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.members)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Members</span>
          </div>

          <div className="space-y-1 p-2 pt-4 sm:pt-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-teal-600" />
            ) : (
              <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.choresCompleted)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Chores Completed</span>
          </div>

          <div className="space-y-1 p-2 pt-4 sm:pt-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-teal-600" />
            ) : (
              <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.listsCount)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Shared Lists</span>
          </div>
        </div>
      </section>

      {/* 3-Column Features Section */}
      <section className="container mx-auto px-4 sm:px-6 py-16 max-w-6xl relative z-10 border-t border-slate-200/60 dark:border-slate-800/60">
        <div className="text-center mb-16 space-y-3">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Designed for modern family living
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm max-w-lg mx-auto font-medium">
            Everything your household needs to run smoothly every single day.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="linear-card linear-card-hover p-6 text-left space-y-4">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <CheckSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Chores & Photo Proof</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Assign chores with reward points and due dates. Kids upload photo proof before parents approve, building healthy household routines.
            </p>
            <Link href="/register" className="inline-flex items-center text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline gap-1 pt-2">
              Learn more <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="linear-card linear-card-hover p-6 text-left space-y-4">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Real-Time Messaging</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Family group channels and direct 1-on-1 private messaging with instant Supabase Realtime updates, voice notes, and quick emoji reactions.
            </p>
            <Link href="/register" className="inline-flex items-center text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline gap-1 pt-2">
              Learn more <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="linear-card linear-card-hover p-6 text-left space-y-4">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Calendar & Shared Lists</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Coordinate family schedules, doctor visits, and check off grocery items together live at the supermarket with percentage progress meters.
            </p>
            <Link href="/register" className="inline-flex items-center text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline gap-1 pt-2">
              Learn more <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works (3 Steps) */}
      <section className="container mx-auto px-4 sm:px-6 py-16 max-w-5xl relative z-10 border-t border-slate-200/60 dark:border-slate-800/60">
        <div className="text-center mb-12 space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-teal-600 dark:text-teal-400">Simple 3-Step Setup</span>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">How Homey Works</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <div className="linear-card p-6 space-y-3">
            <div className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 font-mono">01.</div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Your Family Hub</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-normal">
              Start a new household or join an existing family using a simple 8-character invite code in under 30 seconds.
            </p>
          </div>

          <div className="linear-card p-6 space-y-3">
            <div className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 font-mono">02.</div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Assign Chores & Events</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-normal">
              Add chores with reward points, set calendar appointments, and share live grocery checklists.
            </p>
          </div>

          <div className="linear-card p-6 space-y-3">
            <div className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 font-mono">03.</div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Earn Rewards & Connect</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-normal">
              Kids submit photo proof, parents approve points, and everyone stays in sync with real-time chat.
            </p>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="container mx-auto px-4 sm:px-6 py-16 max-w-6xl relative z-10 border-t border-slate-200/60 dark:border-slate-800/60">
        <div className="text-center mb-14 space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-teal-600 dark:text-teal-400">Loved By Families</span>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">What Household Owners Say</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="linear-card p-6 space-y-4">
            <div className="flex items-center gap-1 text-amber-500 text-sm">★★★★★</div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 italic leading-relaxed font-medium">
              &quot;Homey completely eliminated chore arguments in our house. The kids actually compete on the leaderboard to earn points!&quot;
            </p>
            <div className="flex items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <img src="https://i.pravatar.cc/48?img=10" alt="Sarah M." className="h-10 w-10 rounded-full object-cover" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Sarah Jenkins</h4>
                <span className="text-[10px] text-slate-500 font-medium">Mom of 3 • Household Owner</span>
              </div>
            </div>
          </div>

          <div className="linear-card p-6 space-y-4">
            <div className="flex items-center gap-1 text-amber-500 text-sm">★★★★★</div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 italic leading-relaxed font-medium">
              &quot;The live grocery checklist is a lifesaver. My husband checks off items at the store while I add them from home in real time.&quot;
            </p>
            <div className="flex items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <img src="https://i.pravatar.cc/48?img=12" alt="David R." className="h-10 w-10 rounded-full object-cover" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">David Rivera</h4>
                <span className="text-[10px] text-slate-500 font-medium">Parent & Admin</span>
              </div>
            </div>
          </div>

          <div className="linear-card p-6 space-y-4">
            <div className="flex items-center gap-1 text-amber-500 text-sm">★★★★★</div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 italic leading-relaxed font-medium">
              &quot;Super clean interface, no ads, and 100% free. Having our family calendar, chat, and chores in one app is amazing.&quot;
            </p>
            <div className="flex items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <img src="https://i.pravatar.cc/48?img=15" alt="Elena K." className="h-10 w-10 rounded-full object-cover" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Elena Rostova</h4>
                <span className="text-[10px] text-slate-500 font-medium">Family Coordinator</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="container mx-auto px-4 sm:px-6 py-20 max-w-4xl text-center relative z-10">
        <div className="linear-card p-8 sm:p-12 bg-gradient-to-r from-teal-900 via-slate-900 to-teal-950 text-white border-teal-800/40 space-y-6">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Ready for a smoother family routine?
          </h2>
          <p className="text-teal-100/80 text-sm sm:text-base max-w-xl mx-auto font-normal">
            Create your family hub in 30 seconds. No credit card required, 100% free forever.
          </p>
          <div className="pt-2">
            <Link href="/register">
              <Button size="lg" className="teal-btn-primary h-13 px-8 text-base font-bold rounded-xl gap-2 mx-auto">
                Create Free Family Hub <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 py-12 relative z-20">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                <Home className="h-4 w-4" />
              </div>
              <span className="font-extrabold text-xl text-white">Homey</span>
            </div>
            <p className="text-xs text-slate-400 max-w-xs leading-relaxed font-medium">
              The modern, tactile operating system for household chores, shared calendars, real-time family chat, and lists.
            </p>
          </div>

          <div className="space-y-2 text-xs font-semibold">
            <span className="text-white font-bold block mb-3">Product</span>
            <Link href="/login" className="block hover:text-white transition-colors">Sign In</Link>
            <Link href="/register" className="block hover:text-white transition-colors">Register Hub</Link>
            <Link href="/login" className="block hover:text-white transition-colors">Join with Code</Link>
          </div>

          <div className="space-y-2 text-xs font-semibold">
            <span className="text-white font-bold block mb-3">Platform</span>
            <span className="block text-slate-500">Built with Next.js 16</span>
            <span className="block text-slate-500">Powered by Supabase Realtime</span>
            <span className="block text-slate-500">100% Open & Free</span>
          </div>
        </div>

        <div className="container mx-auto px-4 sm:px-6 max-w-6xl pt-8 mt-8 border-t border-slate-800/80 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} Homey Family OS. All rights reserved.</span>
          <span>Designed with Linear precision & warmth.</span>
        </div>
      </footer>
    </div>
  )
}
