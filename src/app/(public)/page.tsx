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
  CheckCircle2,
} from 'lucide-react'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white">
      {/* Header Navigation */}
      <header className="container mx-auto px-6 h-20 flex items-center justify-between border-b border-slate-800/60">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Home className="h-5 w-5 text-white" />
          </div>
          <span className="font-extrabold text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-indigo-200">
            Homey
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/login">
            <Button variant="ghost" className="text-slate-300 hover:text-white hover:bg-slate-800/80">
              Sign In
            </Button>
          </Link>
          <Link href="/register">
            <Button className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold shadow-lg shadow-indigo-600/30">
              Get Started Free
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-6 py-20 text-center max-w-4xl relative overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-indigo-600/20 blur-[120px] rounded-full pointer-events-none" />
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-950/80 border border-indigo-500/30 text-indigo-300 text-xs font-semibold uppercase tracking-wider mb-8">
          <Sparkles className="h-4 w-4 text-indigo-400 animate-pulse" /> The Complete Household OS
        </div>
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-tight text-white mb-6">
          Bring your family together in{' '}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
            one real-time hub
          </span>
        </h1>
        <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          Manage chores, coordinate shared calendars, chat, track shopping lists, and keep household documents organized — 100% free.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/register">
            <Button size="lg" className="h-13 px-8 text-base bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:opacity-95 text-white font-bold rounded-xl shadow-xl shadow-indigo-600/30 gap-2">
              Create Your Family Hub <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline" className="h-13 px-8 text-base border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 rounded-xl">
              Join with Code
            </Button>
          </Link>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="container mx-auto px-6 py-16 max-w-6xl">
        <h2 className="text-3xl font-bold text-center text-white mb-12">
          Everything your household needs, synchronized
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <Card className="p-6 bg-slate-900/60 border-slate-800 hover:border-indigo-500/40 transition-all rounded-2xl">
            <div className="h-12 w-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Real-Time Family Chat</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Group channels for the whole household and private 1-on-1 chats with instant message syncing and media sharing.
            </p>
          </Card>

          <Card className="p-6 bg-slate-900/60 border-slate-800 hover:border-purple-500/40 transition-all rounded-2xl">
            <div className="h-12 w-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-4">
              <CheckSquare className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Tasks & Chore Proof</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Assign chores with due dates, points, and photo proof completion before parent approval.
            </p>
          </Card>

          <Card className="p-6 bg-slate-900/60 border-slate-800 hover:border-pink-500/40 transition-all rounded-2xl">
            <div className="h-12 w-12 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center mb-4">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Shared Family Calendar</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Keep everyone on schedule with color-coded events, participant tagging, and event reminders.
            </p>
          </Card>
        </div>
      </section>
    </div>
  )
}
