'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  Home,
  MessageSquare,
  CheckSquare,
  Calendar,
  ListTodo,
  ArrowRight,
  Sparkles,
  Users,
  Award,
  Check,
  Clock,
  Loader2,
  Trophy,
  Zap,
  Shield,
} from 'lucide-react'
import { ScrollReveal, ScrollRevealItem } from '@/components/design/motion'
import { ParticleBackground } from '@/components/design/ParticleBackground'

type DemoTab = 'dashboard' | 'chores' | 'lists' | 'calendar' | 'chat'

const FEATURES = [
  { icon: CheckSquare, title: 'Chores & points', desc: 'Assign tasks, approve photo proof, track a household leaderboard.', color: 'bg-indigo-500/10 text-indigo-500' },
  { icon: MessageSquare, title: 'Family chat', desc: 'Group channels and private DMs with realtime sync and voice notes.', color: 'bg-violet-500/10 text-violet-500' },
  { icon: Calendar, title: 'Shared calendar', desc: 'Week-grid view for appointments, pickups, and family events.', color: 'bg-emerald-500/10 text-emerald-500' },
  { icon: ListTodo, title: 'Live lists', desc: 'Grocery and packing lists that update for everyone instantly.', color: 'bg-amber-500/10 text-amber-500' },
]

export default function LandingPage() {
  const supabase = createClient()
  const [activeTab, setActiveTab] = useState<DemoTab>('dashboard')
  const [stats, setStats] = useState({ families: null as number | null, members: null as number | null, choresCompleted: null as number | null, listsCount: null as number | null })
  const [loadingStats, setLoadingStats] = useState(true)

  useEffect(() => {
    async function fetchRealStats() {
      try {
        const [{ count: familiesCount }, { count: membersCount }, { count: choresCount }, { count: listsCount }] = await Promise.all([
          supabase.from('households').select('*', { count: 'exact', head: true }),
          supabase.from('profiles').select('*', { count: 'exact', head: true }),
          supabase.from('tasks').select('*', { count: 'exact', head: true }).in('status', ['completed', 'approved']),
          supabase.from('lists').select('*', { count: 'exact', head: true }),
        ])
        setStats({
          families: familiesCount ?? 0,
          members: membersCount ?? 0,
          choresCompleted: choresCount ?? 0,
          listsCount: listsCount ?? 0,
        })
      } catch (err) {
        console.error(err)
      } finally {
        setLoadingStats(false)
      }
    }
    fetchRealStats()
  }, [])

  const fmt = (n: number | null) => {
    if (n === null) return '—'
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
    return n.toLocaleString()
  }

  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-x-hidden">
      <ParticleBackground className="fixed inset-0 pointer-events-none z-0 opacity-50" />
      <div className="fixed top-20 left-1/4 w-96 h-96 bg-indigo-500/8 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-20 right-1/4 w-80 h-80 bg-violet-500/8 rounded-full blur-3xl pointer-events-none" />

      {/* Nav */}
      <header className="sticky top-0 z-50 glass-panel border-b border-border/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white">
              <Home className="h-4 w-4" />
            </div>
            <span className="font-semibold">Homey</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login"><Button variant="ghost" size="sm" className="hidden sm:inline-flex">Sign in</Button></Link>
            <Link href="/register"><Button size="sm" className="teal-btn-primary rounded-lg gap-1">Get started <ArrowRight className="h-3.5 w-3.5" /></Button></Link>
          </div>
        </div>
      </header>

      {/* Hero — split layout */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-16 lg:pb-24">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="space-y-6 text-left">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full teal-badge text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" /> Free family platform
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-semibold tracking-tight leading-[1.08]">
              Run your household like a{' '}
              <span className="text-gradient">well-oiled team.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-lg">
              Chores, calendars, shopping lists, and family chat — synced in one place. Built for busy families who want less chaos and more cooperation.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link href="/register">
                <Button size="lg" className="w-full sm:w-auto teal-btn-primary h-12 px-7 rounded-xl gap-2">
                  Create your hub <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-12 px-7 rounded-xl">
                  Join with invite code
                </Button>
              </Link>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="flex -space-x-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <img key={i} src={`https://i.pravatar.cc/36?img=${i}`} alt="" className="h-8 w-8 rounded-full border-2 border-background object-cover" />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {loadingStats ? 'Loading…' : <><span className="font-semibold text-foreground">{fmt(stats.families)} families</span> already on Homey</>}
              </p>
            </div>
          </motion.div>

          {/* Live demo preview */}
          <motion.div initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }} className="studio-panel p-4 sm:p-5 shadow-xl">
            <div className="flex items-center gap-1.5 mb-4 pb-3 border-b border-border/60">
              <div className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <div className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              <span className="text-[10px] text-muted-foreground font-mono ml-2">homey.app/preview</span>
            </div>
            <div className="flex gap-1 overflow-x-auto pb-3 mb-4 scrollbar-none">
              {(['dashboard', 'chores', 'lists', 'calendar', 'chat'] as DemoTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium capitalize whitespace-nowrap transition-colors ${
                    activeTab === tab ? 'bg-indigo-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="min-h-[220px]">
              {activeTab === 'dashboard' && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 rounded-lg bg-secondary/60 space-y-2">
                    <p className="section-label">Today</p>
                    <div className="text-xs font-medium flex justify-between"><span>Take out trash</span><Check className="h-3.5 w-3.5 text-emerald-500" /></div>
                    <div className="text-xs font-medium flex justify-between"><span>Wipe counters</span><Clock className="h-3.5 w-3.5 text-amber-500" /></div>
                  </div>
                  <div className="p-3 rounded-lg bg-secondary/60 space-y-2">
                    <p className="section-label">Leaderboard</p>
                    <div className="text-xs flex justify-between"><span className="text-amber-500 font-medium">#1 Alex</span><span className="font-mono text-indigo-500">140</span></div>
                    <div className="text-xs flex justify-between"><span>#2 Sam</span><span className="font-mono text-muted-foreground">95</span></div>
                  </div>
                </div>
              )}
              {activeTab === 'chores' && (
                <div className="p-3 rounded-lg bg-secondary/60 space-y-2">
                  <div className="flex justify-between items-center">
                    <p className="text-sm font-medium">Vacuum living room</p>
                    <span className="teal-badge text-[9px] px-2 py-0.5">Photo proof</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Sam submitted · +25 pts pending approval</p>
                </div>
              )}
              {activeTab === 'lists' && (
                <div className="p-3 rounded-lg bg-secondary/60 flex justify-between items-center">
                  <div><p className="text-sm font-medium">Weekend groceries</p><p className="text-[11px] text-muted-foreground">8 of 10 items</p></div>
                  <span className="text-sm font-mono text-emerald-500">80%</span>
                </div>
              )}
              {activeTab === 'calendar' && (
                <div className="p-3 rounded-lg bg-secondary/60 border-l-2 border-indigo-500">
                  <p className="text-[10px] text-indigo-500 font-medium">Today 4:30 PM</p>
                  <p className="text-sm font-medium">Dental checkup</p>
                </div>
              )}
              {activeTab === 'chat' && (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-secondary/60 text-xs max-w-[85%]"><span className="font-medium text-indigo-500">Mom</span><p className="mt-0.5">Pick up apples on the way home? 🍎</p></div>
                  <div className="p-2.5 rounded-lg teal-btn-primary text-xs text-white max-w-[85%] ml-auto"><span className="font-medium opacity-80">Alex</span><p className="mt-0.5">On it!</p></div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats strip */}
      <ScrollReveal>
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="studio-panel grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-border/60">
            {[
              { label: 'Families', value: stats.families },
              { label: 'Members', value: stats.members },
              { label: 'Chores done', value: stats.choresCompleted },
              { label: 'Active lists', value: stats.listsCount },
            ].map((s) => (
              <div key={s.label} className="p-5 text-center">
                {loadingStats ? <Loader2 className="h-5 w-5 animate-spin mx-auto text-indigo-500" /> : (
                  <p className="text-2xl sm:text-3xl font-semibold font-mono">{fmt(s.value)}</p>
                )}
                <p className="text-[11px] text-muted-foreground mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* Features bento */}
      <ScrollReveal>
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center mb-10 space-y-2">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight">Everything in one hub</h2>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">No more juggling five different apps for one household.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {FEATURES.map((f, i) => (
              <ScrollRevealItem key={f.title} index={i}>
                <div className="studio-panel studio-panel-hover p-5 h-full flex gap-4">
                  <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${f.color}`}>
                    <f.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              </ScrollRevealItem>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* How it works */}
      <ScrollReveal>
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="studio-panel ambient-glow-bg p-6 sm:p-10">
            <h2 className="text-xl sm:text-2xl font-semibold text-center mb-8">Up and running in 30 seconds</h2>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                { step: '01', title: 'Create or join', desc: 'Start a household or enter an 8-character invite code.', icon: Users },
                { step: '02', title: 'Add chores & events', desc: 'Assign tasks with points, set calendar appointments, share lists.', icon: Zap },
                { step: '03', title: 'Stay in sync', desc: 'Approve chores, chat live, and watch the leaderboard grow.', icon: Trophy },
              ].map((item) => (
                <div key={item.step} className="text-center space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-mono text-indigo-500">{item.step}</p>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Testimonials */}
      <ScrollReveal>
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <h2 className="text-xl sm:text-2xl font-semibold text-center mb-8">Families love it</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {[
              { quote: 'The kids actually compete on the leaderboard now. Chore arguments are basically gone.', name: 'Sarah J.', role: 'Mom of 3', img: 10 },
              { quote: 'Live grocery lists while my partner is at the store — game changer.', name: 'David R.', role: 'Parent', img: 12 },
              { quote: 'Calendar, chat, and chores in one clean app. And it\'s free.', name: 'Elena R.', role: 'Coordinator', img: 15 },
            ].map((t, i) => (
              <ScrollRevealItem key={t.name} index={i}>
                <div className="studio-panel p-5 h-full space-y-4">
                  <p className="text-sm text-muted-foreground italic leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-3 pt-3 border-t border-border/60">
                    <img src={`https://i.pravatar.cc/40?img=${t.img}`} alt="" className="h-9 w-9 rounded-full object-cover" />
                    <div>
                      <p className="text-xs font-medium">{t.name}</p>
                      <p className="text-[10px] text-muted-foreground">{t.role}</p>
                    </div>
                  </div>
                </div>
              </ScrollRevealItem>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* CTA */}
      <ScrollReveal y={40}>
        <section className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
          <div className="studio-panel p-8 sm:p-12 space-y-5 border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 via-violet-500/5 to-transparent">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Ready for a smoother family routine?
            </h2>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Create your family hub in 30 seconds. No credit card, no ads, free forever.
            </p>
            <Link href="/register">
              <Button size="lg" className="teal-btn-primary h-12 px-8 rounded-xl gap-2">
                Get started free <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>
      </ScrollReveal>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border bg-secondary/30 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white">
              <Home className="h-3.5 w-3.5" />
            </div>
            <span className="font-semibold text-foreground">Homey</span>
            <span className="hidden sm:inline">· Family OS</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-foreground transition-colors">Sign in</Link>
            <Link href="/register" className="hover:text-foreground transition-colors">Register</Link>
          </div>
          <p className="flex items-center gap-1"><Shield className="h-3 w-3" /> © {new Date().getFullYear()} Homey</p>
        </div>
      </footer>
    </div>
  )
}
