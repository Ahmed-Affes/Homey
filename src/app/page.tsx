'use client'

import Link from 'next/link'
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
} from 'lucide-react'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300 relative overflow-hidden">
      {/* Subtle Background Structural Grid Lines */}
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

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 w-full max-w-md mx-auto sm:max-w-none mb-16">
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

        {/* Clean Flat UI Product Mockup Below Hero */}
        <div className="linear-card p-4 sm:p-6 text-left max-w-5xl mx-auto border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl relative overflow-hidden">
          {/* Mock Window Controls Header */}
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

          {/* Inner Mock Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Task Card Mock */}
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

            {/* Leaderboard Rank Mock */}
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

            {/* Grocery Checklist Progress Mock */}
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

      {/* Asymmetric Feature Sections */}
      <section className="container mx-auto px-4 sm:px-6 py-20 max-w-6xl space-y-24 relative z-10">
        {/* Asymmetric Section 1: Text Left, Visual Right */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-4 text-left">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200 dark:border-teal-800">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Real-Time Family Messaging
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg leading-relaxed font-normal">
              Household group channels and direct 1-on-1 private messaging with instant Supabase Realtime synchronization. Share voice notes, photo updates, and quick emojis in a clean, private family space.
            </p>
          </div>

          <div className="linear-card p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="h-9 w-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-xs">
                FG
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Family Group Channel</h4>
                <span className="text-xs text-slate-500 font-medium">4 members active</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 max-w-[85%] space-y-1">
                <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400 block">Mom</span>
                <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">Hey everyone, dinner is at 6:30 tonight! Bring your favorite games 🍕</p>
              </div>

              <div className="p-3 rounded-xl bg-teal-600 text-white max-w-[85%] ml-auto space-y-1 shadow-md shadow-teal-600/20">
                <span className="text-[11px] font-bold text-teal-100 block">You</span>
                <p className="text-xs font-medium">Awesome! Taking out the recycling now to earn my 15 points 👍</p>
              </div>
            </div>
          </div>
        </div>

        {/* Asymmetric Section 2: Visual Left, Text Right */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="order-2 md:order-1 linear-card p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Chore Approval Widget</h4>
              </div>
              <span className="text-xs font-extrabold text-amber-500 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-800">
                +20 Points
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex justify-between items-center">
                <h5 className="text-xs font-extrabold text-slate-900 dark:text-white">Walk the dog & refill water bowl</h5>
                <span className="text-[10px] font-bold text-slate-400 uppercase">High Priority</span>
              </div>
              <p className="text-xs text-slate-500 font-medium">Submitted by Alex with photo proof</p>
              <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-500 font-medium">
                📷 DogWalkProof_0810.jpg
              </div>
              <Button className="w-full teal-btn-primary h-9 text-xs font-bold rounded-lg">
                Approve & Award +20 Pts
              </Button>
            </div>
          </div>

          <div className="order-1 md:order-2 space-y-4 text-left">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200 dark:border-teal-800">
              <CheckSquare className="h-6 w-6" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Tasks & Photo Proof
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg leading-relaxed font-normal">
              Assign chores with due dates, priorities, and reward points. Kids submit photo proof before parents approve completion, turning household chores into a fun, rewarding family habit.
            </p>
          </div>
        </div>

        {/* Asymmetric Section 3: Text Left, Visual Right */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-4 text-left">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200 dark:border-teal-800">
              <Calendar className="h-6 w-6" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Shared Calendar & Lists
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg leading-relaxed font-normal">
              Coordinate family schedules, color-coded appointments, and check off grocery items together live at the store with real-time percentage progress bars.
            </p>
          </div>

          <div className="linear-card p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ListTodo className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Shared Grocery Checklist</h4>
              </div>
              <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400">3 of 4 Done</span>
            </div>

            <div className="space-y-2">
              {['Organic Eggs', 'Fresh Strawberries', 'Almond Milk'].map((item) => (
                <div key={item} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 line-through opacity-60">{item}</span>
                  <Check className="h-4 w-4 text-emerald-500" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Feature Grid: Designed for Every Household Member */}
      <section className="container mx-auto px-4 sm:px-6 py-16 max-w-6xl relative z-10 border-t border-slate-200/60 dark:border-slate-800/60">
        <div className="text-center mb-16 space-y-3">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Designed for every household member
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm max-w-lg mx-auto font-medium">
            From parents delegating chores to kids earning rewards points.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="linear-card linear-card-hover p-6 text-left space-y-4">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200 dark:border-teal-800">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Parents & Guardians</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Delegate chores, approve photo proof submissions, manage family events, and track household reward points.
            </p>
          </div>

          <div className="linear-card linear-card-hover p-6 text-left space-y-4">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200 dark:border-teal-800">
              <Award className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Kids & Teens</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Check off chores, upload photo proof, climb the family leaderboard, and earn points for household rewards.
            </p>
          </div>

          <div className="linear-card linear-card-hover p-6 text-left space-y-4">
            <div className="h-12 w-12 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200 dark:border-teal-800">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Extended Family</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-normal">
              Stay connected with live channel chat, event reminders, shared grocery lists, and family announcements.
            </p>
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
          <div className="space-y-3">
            <div className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 font-mono">01.</div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Your Family Hub</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Start a new household or join an existing family using a simple 8-character invite code.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 font-mono">02.</div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Assign Chores & Events</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Add chores with reward points, set calendar appointments, and share live grocery checklists.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 font-mono">03.</div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Earn Points & Connect</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Kids submit photo proof, parents approve points, and everyone stays in sync with real-time chat.
            </p>
          </div>
        </div>
      </section>

      {/* Minimal Clean Dark Footer */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 py-12 relative z-20">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <Home className="h-4 w-4" />
            </div>
            <span className="font-extrabold text-lg text-white">Homey</span>
            <span className="text-xs text-slate-500 font-medium">© {new Date().getFullYear()} Homey Family OS</span>
          </div>

          <div className="flex items-center gap-6 text-xs font-semibold text-slate-400">
            <Link href="/login" className="hover:text-white transition-colors">Sign In</Link>
            <Link href="/register" className="hover:text-white transition-colors">Register</Link>
            <span className="text-slate-600">•</span>
            <span>Built with Next.js & Supabase</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
