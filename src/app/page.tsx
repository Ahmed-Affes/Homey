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
  Play,
  Volume2,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react'
import { ScrollReveal, ScrollRevealItem } from '@/components/design/motion'

export default function LandingPage() {
  const supabase = createClient()

  // Active Interactive Demo Tab State (seve.live interactive hero canvas)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'chores' | 'lists' | 'calendar' | 'chat'>('dashboard')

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
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden ambient-glow-bg">
      <div className="absolute inset-0 mesh-grid-bg pointer-events-none opacity-70" />

      <header className="sticky top-0 z-50 w-full glass-panel border-b border-border/60 py-3">
        <div className="container mx-auto px-4 max-w-6xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25 shrink-0">
              <Home className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-lg tracking-tight text-foreground leading-none">Homey</span>
              <span className="text-[10px] uppercase font-medium tracking-wider text-muted-foreground mt-0.5">Family OS</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 rounded-2xl text-xs sm:text-sm px-4 font-bold">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button className="teal-btn-primary px-5 h-10 text-xs sm:text-sm font-extrabold rounded-2xl gap-1.5 shadow-md shadow-indigo-500/30">
                Get Started <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 pt-16 sm:pt-24 pb-16 text-center max-w-5xl relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full teal-badge text-[11px] sm:text-xs font-medium mb-8">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500 shrink-0" /> Modern household management
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-7xl font-semibold tracking-tight leading-[1.05] text-foreground mb-6">
          Your family operating system,{' '}
          <span className="text-gradient">reimagined for modern living.</span>
        </h1>

        <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          Coordinate chores with photo proof approvals, live shopping checklists, shared calendars, real-time family chat, and earned point rewards — 100% free forever.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 w-full max-w-md mx-auto sm:max-w-none mb-12">
          <Link href="/register" className="w-full sm:w-auto">
            <Button size="lg" className="w-full sm:w-auto teal-btn-primary h-14 px-9 text-base font-extrabold rounded-2xl gap-2 shadow-xl shadow-indigo-500/25">
              Create Your Family Hub <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
          <Link href="/login" className="w-full sm:w-auto">
            <Button size="lg" variant="outline" className="w-full sm:w-auto h-14 px-9 text-base font-extrabold text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl backdrop-blur-md">
              Join with Code
            </Button>
          </Link>
        </div>

        {/* Live Social Proof Stack */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-16">
          <div className="flex -space-x-2 shrink-0">
            {[1, 2, 3, 4, 5].map((idx) => (
              <img
                key={idx}
                src={`https://i.pravatar.cc/40?img=${idx}`}
                alt="Family member avatar"
                className="h-9 w-9 rounded-full border-2 border-white dark:border-slate-900 object-cover shadow-sm"
              />
            ))}
          </div>
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
            <span className="font-extrabold text-slate-900 dark:text-white">
              {loadingStats ? '...' : `${formatStatNumber(stats.families)} families`}
            </span>
            <span>already using Homey daily</span>
            <span className="text-amber-500 font-extrabold ml-1">★★★★★</span>
            <span className="text-slate-400 dark:text-slate-500 font-mono">(4.9/5)</span>
          </div>
        </div>

        {/* Seve.live Style Interactive Editor Demo Canvas */}
        <ScrollReveal delay={0.15}>
        <div className="p-4 sm:p-6 text-left max-w-5xl mx-auto rounded-2xl shadow-2xl relative overflow-hidden studio-panel">
          {/* Top Window Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-rose-500/80" />
              <div className="h-3 w-3 rounded-full bg-amber-500/80" />
              <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 ml-2 font-mono">homey.app/studio-demo</span>
            </div>

            {/* Interactive Canvas Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs font-bold">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('chores')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'chores' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Chores & Points
              </button>
              <button
                onClick={() => setActiveTab('lists')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'lists' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Live Lists
              </button>
              <button
                onClick={() => setActiveTab('calendar')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'calendar' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Calendar
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'chat' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Group Chat
              </button>
            </div>
          </div>

          {/* Interactive Canvas Content */}
          <div className="min-h-[300px] flex flex-col justify-center">
            {activeTab === 'dashboard' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Today&apos;s Chores</span>
                    <span className="text-[10px] font-extrabold text-indigo-500 dark:text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-teal-300 dark:border-indigo-900">+15 pts</span>
                  </div>
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Take out recycling & trash</span>
                      <Check className="h-4 w-4 text-emerald-500" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Wipe kitchen counters</span>
                      <Clock className="h-3.5 w-3.5 text-amber-500" />
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Leaderboard</span>
                    <Award className="h-4 w-4 text-amber-500" />
                  </div>
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-amber-500">#1</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Alex Morgan</span>
                      </div>
                      <span className="text-xs font-extrabold text-indigo-500 dark:text-indigo-400">140 pts</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">#2</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Sam Morgan</span>
                      </div>
                      <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">95 pts</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Weekly Groceries</span>
                    <span className="text-xs font-mono font-extrabold text-indigo-500 dark:text-indigo-400">75%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 w-3/4 rounded-full" />
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xs">
                    <span className="text-xs font-bold text-slate-400 line-through">Organic Whole Milk (2L)</span>
                    <Check className="h-4 w-4 text-emerald-500" />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'chores' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-200">Task: Vacuum living room rug</h4>
                    <span className="teal-badge text-[10px] uppercase font-bold px-2.5 py-0.5">Photo Proof Attached</span>
                  </div>
                  <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <img src="https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=200&q=80" alt="Proof" className="h-16 w-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Submitted by Sam (Child)</span>
                      <span className="text-[11px] text-indigo-500 dark:text-indigo-400 font-extrabold flex items-center gap-1"><Award className="h-3.5 w-3.5 text-amber-500" /> +25 Reward Points</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'lists' && (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckSquare className="h-5 w-5 text-indigo-500 dark:text-indigo-400" />
                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-200">Weekend Groceries List</h4>
                      <span className="text-xs text-slate-500 dark:text-slate-400">8 of 10 items bought • Real-time Sync</span>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950 px-3 py-1 rounded-xl border border-emerald-300 dark:border-emerald-800">80% Done</span>
                </div>
              </div>
            )}

            {activeTab === 'calendar' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-indigo-500 dark:text-indigo-400">Today at 4:30 PM</span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Dr. Smith Clinic</span>
                  </div>
                  <h4 className="font-extrabold text-base text-slate-900 dark:text-slate-200">Pediatric Dental Checkup</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Participating: Mom, Alex, Sam</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">Saturday 10:00 AM</span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Community Park</span>
                  </div>
                  <h4 className="font-extrabold text-base text-slate-900 dark:text-slate-200">Family Outdoor Picnic & Games</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Participating: All Household Members</p>
                </div>
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-3">
                  <img src="https://i.pravatar.cc/32?img=1" alt="Mom" className="h-8 w-8 rounded-full border border-indigo-500" />
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-200 shadow-xs">
                    <span className="font-extrabold text-indigo-500 dark:text-indigo-400 block mb-0.5">Mom</span>
                    Can someone pick up fresh apples on the way back from school? 🍎
                  </div>
                </div>
                <div className="flex items-center gap-3 justify-end">
                  <div className="teal-btn-primary p-2.5 rounded-2xl text-xs text-white shadow-xs">
                    <span className="font-extrabold text-teal-100 block mb-0.5">Alex</span>
                    I got it! Added to the shared list. 👍
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        </ScrollReveal>
      </section>

      {/* Live Stats Counters Banner */}
      <ScrollReveal>
      <section className="container mx-auto px-4 py-12 max-w-6xl relative z-10">
        <div className="studio-panel p-6 sm:p-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 shadow-xl">
          <div className="space-y-1 p-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-500" />
            ) : (
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.families)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Registered Families</span>
          </div>

          <div className="space-y-1 p-2 pt-4 sm:pt-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-500" />
            ) : (
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.members)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Members</span>
          </div>

          <div className="space-y-1 p-2 pt-4 sm:pt-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-500" />
            ) : (
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.choresCompleted)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Chores Completed</span>
          </div>

          <div className="space-y-1 p-2 pt-4 sm:pt-2">
            {loadingStats ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-500" />
            ) : (
              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white font-mono">
                {formatStatNumber(stats.listsCount)}
              </div>
            )}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Shared Lists</span>
          </div>
        </div>
      </section>
      </ScrollReveal>

      {/* 3-Column Features Section */}
      <ScrollReveal>
      <section className="container mx-auto px-4 py-16 max-w-6xl relative z-10">
        <div className="text-center mb-16 space-y-3">
          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            Designed for modern family living
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-base max-w-lg mx-auto font-medium">
            Everything your household needs to run smoothly every single day.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <ScrollRevealItem index={0}>
          <div className="studio-panel studio-panel-hover p-6 text-left space-y-4 h-full">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
              <CheckSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">Chores & Photo Proof</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Assign chores with reward points and due dates. Kids upload photo proof before parents approve, building healthy household routines.
            </p>
            <Link href="/register" className="inline-flex items-center text-xs font-extrabold text-indigo-500 dark:text-indigo-400 hover:underline gap-1 pt-2">
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          </ScrollRevealItem>

          <ScrollRevealItem index={1}>
          <div className="studio-panel studio-panel-hover p-6 text-left space-y-4 h-full">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">Real-Time Messaging</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Family group channels and direct 1-on-1 private messaging with instant Supabase Realtime updates, voice notes, and quick emoji reactions.
            </p>
            <Link href="/register" className="inline-flex items-center text-xs font-extrabold text-indigo-500 dark:text-indigo-400 hover:underline gap-1 pt-2">
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          </ScrollRevealItem>

          <ScrollRevealItem index={2}>
          <div className="studio-panel studio-panel-hover p-6 text-left space-y-4 h-full">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">Calendar & Shared Lists</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Coordinate family schedules, doctor visits, and check off grocery items together live at the supermarket with percentage progress meters.
            </p>
            <Link href="/register" className="inline-flex items-center text-xs font-extrabold text-indigo-500 dark:text-indigo-400 hover:underline gap-1 pt-2">
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          </ScrollRevealItem>
        </div>
      </section>
      </ScrollReveal>

      {/* How It Works (3 Steps) */}
      <ScrollReveal>
      <section className="container mx-auto px-4 py-16 max-w-5xl relative z-10">
        <div className="text-center mb-12 space-y-2">
          <span className="text-xs font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400">Simple Setup</span>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white">How Homey Works</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <ScrollRevealItem index={0}>
          <div className="studio-panel p-6 space-y-3 h-full">
            <div className="text-2xl font-black text-indigo-500 dark:text-indigo-400 font-mono">01.</div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Create Your Family Hub</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              Start a new household or join an existing family using a simple 8-character invite code in under 30 seconds.
            </p>
          </div>
          </ScrollRevealItem>

          <ScrollRevealItem index={1}>
          <div className="studio-panel p-6 space-y-3 h-full">
            <div className="text-2xl font-black text-indigo-500 dark:text-indigo-400 font-mono">02.</div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Assign Chores & Events</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              Add chores with reward points, set calendar appointments, and share live grocery checklists.
            </p>
          </div>
          </ScrollRevealItem>

          <ScrollRevealItem index={2}>
          <div className="studio-panel p-6 space-y-3 h-full">
            <div className="text-2xl font-black text-indigo-500 dark:text-indigo-400 font-mono">03.</div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Earn Rewards & Connect</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              Kids submit photo proof, parents approve points, and everyone stays in sync with real-time chat.
            </p>
          </div>
          </ScrollRevealItem>
        </div>
      </section>
      </ScrollReveal>

      {/* Testimonials */}
      <ScrollReveal>
      <section className="container mx-auto px-4 py-16 max-w-6xl relative z-10">
        <div className="text-center mb-14 space-y-2">
          <span className="text-xs font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400">Loved By Families</span>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white">What Household Owners Say</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <ScrollRevealItem index={0}>
          <div className="studio-panel p-6 space-y-4 h-full">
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
          </ScrollRevealItem>

          <ScrollRevealItem index={1}>
          <div className="studio-panel p-6 space-y-4 h-full">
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
          </ScrollRevealItem>

          <ScrollRevealItem index={2}>
          <div className="studio-panel p-6 space-y-4 h-full">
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
          </ScrollRevealItem>
        </div>
      </section>
      </ScrollReveal>

      {/* Final CTA Section */}
      <ScrollReveal y={48}>
      <section className="container mx-auto px-4 py-20 max-w-4xl text-center relative z-10">
        <div className="studio-panel p-8 sm:p-12 space-y-6 rounded-2xl shadow-xl border border-indigo-500/20 bg-gradient-to-br from-indigo-50 via-violet-50/80 to-background dark:from-slate-900 dark:via-indigo-950/80 dark:to-slate-950 dark:border-indigo-500/20 dark:text-white">
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground dark:text-white">
            Ready for a smoother family routine?
          </h2>
          <p className="text-muted-foreground dark:text-indigo-200/80 text-sm sm:text-base max-w-xl mx-auto">
            Create your family hub in 30 seconds. No credit card required, 100% free forever.
          </p>
          <div className="pt-2">
            <Link href="/register">
              <Button size="lg" className="teal-btn-primary h-12 px-8 text-base font-semibold rounded-xl gap-2 mx-auto">
                Create Free Family Hub <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
      </ScrollReveal>

      {/* Footer */}
      <ScrollReveal y={24} delay={0.1}>
      <footer className="bg-secondary/50 dark:bg-zinc-950 text-muted-foreground border-t border-border py-12 relative z-20">
        <div className="container mx-auto px-4 max-w-6xl grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center">
                <Home className="h-4 w-4" />
              </div>
              <span className="font-semibold text-xl text-foreground">Homey</span>
            </div>
            <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
              The modern operating system for household chores, shared calendars, real-time family chat, and lists.
            </p>
          </div>

          <div className="space-y-2 text-xs font-medium">
            <span className="text-foreground font-semibold block mb-3">Product</span>
            <Link href="/login" className="block hover:text-foreground transition-colors">Sign In</Link>
            <Link href="/register" className="block hover:text-foreground transition-colors">Register Hub</Link>
            <Link href="/login" className="block hover:text-foreground transition-colors">Join with Code</Link>
          </div>

          <div className="space-y-2 text-xs font-medium">
            <span className="text-foreground font-semibold block mb-3">Platform</span>
            <span className="block text-muted-foreground">Built with Next.js 16</span>
            <span className="block text-muted-foreground">Powered by Supabase Realtime</span>
            <span className="block text-muted-foreground">100% Open & Free</span>
          </div>
        </div>

        <div className="container mx-auto px-4 max-w-6xl pt-8 mt-8 border-t border-border text-xs text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} Homey Family OS. All rights reserved.</span>
          <span>Designed with care for modern families.</span>
        </div>
      </footer>
      </ScrollReveal>
    </div>
  )
}
