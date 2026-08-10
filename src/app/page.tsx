import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
} from 'lucide-react'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white relative overflow-hidden">
      {/* Background Decorative Clay Orbs */}
      <div className="absolute top-[-100px] left-[-100px] w-72 sm:w-96 h-72 sm:h-96 bg-indigo-600/30 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-[20%] right-[-100px] w-80 sm:w-[30rem] h-80 sm:h-[30rem] bg-purple-600/25 rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute bottom-[10%] left-[20%] w-72 sm:w-80 h-72 sm:h-80 bg-pink-600/20 rounded-full blur-[140px] pointer-events-none" />

      {/* Header Navigation */}
      <header className="container mx-auto px-4 sm:px-6 h-20 sm:h-24 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/40 clay-badge shrink-0">
            <Home className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-xl sm:text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-indigo-200">
              Homey
            </span>
            <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-widest text-indigo-400">
              Family OS
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/login">
            <Button variant="ghost" className="text-slate-300 hover:text-white hover:bg-slate-900/60 rounded-xl text-xs sm:text-sm px-3 sm:px-5">
              Sign In
            </Button>
          </Link>
          <Link href="/register">
            <Button className="clay-btn-primary px-3.5 sm:px-6 h-10 sm:h-11 text-xs sm:text-sm font-bold rounded-xl gap-1.5 shadow-lg shadow-indigo-600/30">
              Get Started <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 sm:px-6 pt-8 sm:pt-16 pb-16 sm:pb-24 text-center max-w-4xl relative z-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full clay-card bg-slate-900/80 border-indigo-500/30 text-indigo-300 text-[11px] sm:text-xs font-bold uppercase tracking-wider mb-6 sm:mb-8 clay-pill">
          <Sparkles className="h-3.5 w-3.5 text-indigo-400 animate-pulse shrink-0" /> Tactile & Real-Time Household OS
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-7xl font-extrabold tracking-tight leading-tight text-white mb-4 sm:mb-6">
          Bring your family together in{' '}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400">
            one 3D clay hub
          </span>
        </h1>

        <p className="text-sm sm:text-lg md:text-xl text-slate-300 max-w-2xl mx-auto mb-8 sm:mb-10 leading-relaxed font-normal px-2">
          Manage chores with photo proof, coordinate shared family calendars, chat in real time, check off groceries together, and earn household reward points — 100% free.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 w-full max-w-md mx-auto sm:max-w-none">
          <Link href="/register" className="w-full sm:w-auto">
            <Button size="lg" className="w-full sm:w-auto clay-btn-primary h-12 sm:h-14 px-7 sm:px-9 text-sm sm:text-base font-bold rounded-2xl gap-2 shadow-2xl">
              Create Your Family Hub <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          </Link>
          <Link href="/login" className="w-full sm:w-auto">
            <Button size="lg" variant="outline" className="w-full sm:w-auto clay-btn-secondary h-12 sm:h-14 px-7 sm:px-9 text-sm sm:text-base font-bold text-slate-200 rounded-2xl">
              Join with Code
            </Button>
          </Link>
        </div>
      </section>

      {/* Feature Clay Cards */}
      <section className="container mx-auto px-4 sm:px-6 py-12 sm:py-16 max-w-6xl relative z-10">
        <div className="text-center mb-10 sm:mb-16 space-y-2">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white">
            Designed for every household member
          </h2>
          <p className="text-slate-400 text-xs sm:text-sm max-w-lg mx-auto font-medium">
            From parents delegating chores to kids earning rewards points.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          <div className="clay-card-indigo p-6 sm:p-8 space-y-4 hover:scale-[1.02] transition-transform duration-300">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill">
              <MessageSquare className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white">Real-Time Family Chat</h3>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Household group channels and direct 1-on-1 private messaging with instant Supabase Realtime synchronization.
            </p>
          </div>

          <div className="clay-card-purple p-6 sm:p-8 space-y-4 hover:scale-[1.02] transition-transform duration-300">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-pill">
              <CheckSquare className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white">Tasks & Photo Proof</h3>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Assign chores with due dates and points. Kids submit photo proof before parents approve completion.
            </p>
          </div>

          <div className="clay-card-pink p-6 sm:p-8 space-y-4 hover:scale-[1.02] transition-transform duration-300">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-pink-500/20 text-pink-300 flex items-center justify-center clay-pill">
              <Calendar className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white">Shared Calendar & Lists</h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              Coordinate family schedules, color-coded appointments, and check off grocery items together live at the store.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
