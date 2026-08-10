'use client'

import Link from 'next/link'
import { Home, Sparkles, CheckSquare, MessageSquare, Calendar, ShieldCheck, Heart } from 'lucide-react'

interface AuthLayoutProps {
  children: React.ReactNode
  title: string
  subtitle: string
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row relative overflow-hidden selection:bg-indigo-500 selection:text-white">
      {/* Background Glowing Ambient Orbs */}
      <div className="absolute -top-32 -left-32 w-[30rem] h-[30rem] bg-indigo-600/20 rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute top-1/2 right-0 w-[35rem] h-[35rem] bg-purple-600/15 rounded-full blur-[180px] pointer-events-none" />
      <div className="absolute -bottom-32 left-1/3 w-[25rem] h-[25rem] bg-pink-600/15 rounded-full blur-[150px] pointer-events-none" />

      {/* Left Side: Visual Hero Showcase */}
      <div className="hidden lg:flex lg:w-1/2 p-8 xl:p-12 flex-col justify-between relative z-10 border-r border-slate-800/60 bg-gradient-to-br from-slate-950 via-slate-900/60 to-indigo-950/40">
        {/* Brand Header */}
        <Link href="/" className="flex items-center gap-3 w-fit">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center clay-badge shadow-indigo-500/40">
            <Home className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-indigo-200">
              Homey
            </span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-400">
              Family Operating System
            </span>
          </div>
        </Link>

        {/* Hero Copy & Visual Clay Features */}
        <div className="my-auto py-6 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full clay-card bg-indigo-950/80 border-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-wider clay-pill">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400 animate-pulse" /> Effortless Family Harmony
          </div>

          <h2 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight text-white">
            Manage your household in{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400">
              perfect real-time sync.
            </span>
          </h2>

          <p className="text-slate-300 text-sm xl:text-base leading-relaxed font-normal">
            Join thousands of households managing daily chores, photo proof approvals, shared calendars, shopping lists, and family channels — all in one free platform.
          </p>

          {/* Feature Showcase Pills */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="clay-card p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill shrink-0">
                <CheckSquare className="h-4.5 w-4.5" />
              </div>
              <div className="flex flex-col truncate">
                <span className="text-xs font-bold text-white truncate">Chores & Proof</span>
                <span className="text-[10px] text-slate-400 truncate">Points & approval</span>
              </div>
            </div>

            <div className="clay-card p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-pill shrink-0">
                <MessageSquare className="h-4.5 w-4.5" />
              </div>
              <div className="flex flex-col truncate">
                <span className="text-xs font-bold text-white truncate">Live Family Chat</span>
                <span className="text-[10px] text-slate-400 truncate">Group & direct</span>
              </div>
            </div>

            <div className="clay-card p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-pink-500/20 text-pink-300 flex items-center justify-center clay-pill shrink-0">
                <Calendar className="h-4.5 w-4.5" />
              </div>
              <div className="flex flex-col truncate">
                <span className="text-xs font-bold text-white truncate">Shared Schedule</span>
                <span className="text-[10px] text-slate-400 truncate">Color-coded events</span>
              </div>
            </div>

            <div className="clay-card p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center clay-pill shrink-0">
                <ShieldCheck className="h-4.5 w-4.5" />
              </div>
              <div className="flex flex-col truncate">
                <span className="text-xs font-bold text-white truncate">Role Controls</span>
                <span className="text-[10px] text-slate-400 truncate">Parents, Kids, Guests</span>
              </div>
            </div>
          </div>

          {/* Testimonial Quote */}
          <div className="clay-card-indigo p-4 rounded-2xl flex items-start gap-3">
            <Heart className="h-4 w-4 text-pink-400 fill-pink-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs italic text-slate-200 leading-relaxed font-medium">
                &quot;Homey completely changed how our family organizes chores. The kids love earning points!&quot;
              </p>
              <span className="text-[10px] font-bold text-indigo-300 block">— Sarah M., Household Owner</span>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-[11px] text-slate-500 font-medium">
          © {new Date().getFullYear()} Homey Family OS. 100% Free & Open Source.
        </div>
      </div>

      {/* Right Side: Auth Form Container */}
      <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative z-10 w-full max-w-lg mx-auto min-h-screen lg:min-h-0">
        {/* Mobile Header Logo */}
        <div className="lg:hidden flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center clay-badge shadow-indigo-500/30">
            <Home className="h-5 w-5 text-white" />
          </div>
          <span className="font-extrabold text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-indigo-200">
            Homey
          </span>
        </div>

        <div className="w-full space-y-4">
          <div className="text-center space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">{title}</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
