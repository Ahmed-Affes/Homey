'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/ThemeToggle'
import { AmbientBackground } from '@/components/design/AmbientBackground'
import { ScrollReveal, ScrollRevealItem } from '@/components/design/motion'
import { cn } from '@/lib/utils'
import {
  Home,
  ArrowRight,
  CheckSquare,
  MessageSquare,
  Calendar,
  ListTodo,
  ChefHat,
  Users,
  Bell,
  Shield,
  Zap,
  Loader2,
  Sparkles,
  CircleDot,
  ChevronRight,
  Wifi,
  Plus,
  Minus,
  HelpCircle,
} from 'lucide-react'

type PreviewTab = 'dashboard' | 'chores' | 'meals' | 'calendar' | 'chat'

const PREVIEW_TABS: { id: PreviewTab; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'chores', label: 'Chores', icon: CheckSquare },
  { id: 'meals', label: 'Meals', icon: ChefHat },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
]

const BENTO = [
  {
    title: 'Chores that actually get done',
    desc: 'Kanban board, photo proof, points, and per-person approvals — no more “I thought someone else did it.”',
    icon: CheckSquare,
    className: 'md:col-span-2 md:row-span-2',
    accent: 'from-indigo-500/15 to-violet-500/5',
    iconClass: 'text-indigo-500 bg-indigo-500/10',
  },
  {
    title: 'Meal planner + groceries',
    desc: 'Who cooks tonight, dinner wishes, missing ingredients → grocery list in one tap.',
    icon: ChefHat,
    className: 'md:col-span-1',
    accent: 'from-amber-500/15 to-orange-500/5',
    iconClass: 'text-amber-500 bg-amber-500/10',
  },
  {
    title: 'Live presence',
    desc: 'See who’s home, online, or away — across chat, family roster, and sidebar.',
    icon: Wifi,
    className: 'md:col-span-1',
    accent: 'from-emerald-500/15 to-teal-500/5',
    iconClass: 'text-emerald-500 bg-emerald-500/10',
  },
  {
    title: 'Shared calendar',
    desc: 'Week view, RSVPs, color-coded events — pickups, appointments, family plans.',
    icon: Calendar,
    className: 'md:col-span-1',
    accent: 'from-cyan-500/15 to-sky-500/5',
    iconClass: 'text-cyan-500 bg-cyan-500/10',
  },
  {
    title: 'Family chat',
    desc: 'Household channel, private DMs, voice notes, and realtime sync.',
    icon: MessageSquare,
    className: 'md:col-span-1',
    accent: 'from-violet-500/15 to-purple-500/5',
    iconClass: 'text-violet-500 bg-violet-500/10',
  },
  {
    title: 'Smart lists',
    desc: 'Groceries by aisle, store mode, pantry inventory — not another task app.',
    icon: ListTodo,
    className: 'md:col-span-2',
    accent: 'from-rose-500/10 to-pink-500/5',
    iconClass: 'text-rose-500 bg-rose-500/10',
  },
]

type FaqCategory = 'all' | 'start' | 'family' | 'features' | 'privacy'

const FAQ_CATEGORIES: { id: FaqCategory; label: string; icon: typeof Home }[] = [
  { id: 'all', label: 'All', icon: HelpCircle },
  { id: 'start', label: 'Getting started', icon: Sparkles },
  { id: 'family', label: 'Family & roles', icon: Users },
  { id: 'features', label: 'Features', icon: Zap },
  { id: 'privacy', label: 'Privacy', icon: Shield },
]

const FAQ: { id: string; category: Exclude<FaqCategory, 'all'>; q: string; a: string }[] = [
  { id: 'free', category: 'start', q: 'Is Homey really free?', a: 'Yes — no credit card, no ads, no premium tier. Built for families, not investors.' },
  { id: 'invite', category: 'start', q: 'How do I invite my family?', a: 'Create a household and share your 8-character code or invite link. Members join in seconds from any device.' },
  { id: 'setup', category: 'start', q: 'How long does setup take?', a: 'About 30 seconds to create a household. Add chores, lists, or calendar events whenever you are ready — nothing is required upfront.' },
  { id: 'join', category: 'start', q: 'Can I join an existing household?', a: 'Yes. Use the invite code or link from a parent in your family. You land straight in the shared hub — no duplicate setup.' },
  { id: 'kids', category: 'family', q: 'Can kids have accounts?', a: 'Yes. Child roles with limited permissions; parents can upgrade them when they are ready for more responsibility.' },
  { id: 'roles', category: 'family', q: 'What is the difference between parents and adults?', a: 'Parents manage household settings, invite codes, and member roles. Adults and kids participate in chores, lists, chat, and calendar — with permissions set by parents.' },
  { id: 'multiple', category: 'family', q: 'Can I be in more than one household?', a: 'You can join multiple households (e.g. your home and a grandparents house) and switch between them from settings.' },
  { id: 'mobile', category: 'features', q: 'Does it work on phones?', a: 'Fully responsive on iPhone, Android, and tablets. Add to your home screen for an app-like experience with push notifications.' },
  { id: 'points', category: 'features', q: 'How do chore points work?', a: 'Assign point values to tasks. When a chore is completed and approved, points go to the member — visible on the family leaderboard.' },
  { id: 'groceries', category: 'features', q: 'Can we shop from the same grocery list?', a: 'Yes. Lists sync in realtime. Use aisle mode at the store or store mode to check items off as you go — everyone sees updates instantly.' },
  { id: 'meals', category: 'features', q: 'Does the meal planner link to groceries?', a: 'Plan who cooks each night, collect dinner wishes, and send missing ingredients to your grocery list in one tap.' },
  { id: 'notifications', category: 'features', q: 'Do you support push notifications?', a: 'Yes — for new chores, chat messages, calendar reminders, and approvals. Enable them when you add Homey to your home screen.' },
  { id: 'private', category: 'privacy', q: 'Is my household data private?', a: 'Each household is isolated. Only invited members can see your lists, tasks, chat, and calendar. We do not sell data or show ads.' },
  { id: 'delete', category: 'privacy', q: 'Can I delete my account?', a: 'Yes, from settings. You can leave a household or delete your profile entirely. Parents can dissolve a household when needed.' },
]

function PreviewPanel({ tab }: { tab: PreviewTab }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25 }}
        className="h-full min-h-[240px] sm:min-h-[280px] p-3 sm:p-4 overflow-hidden"
      >
        {tab === 'dashboard' && (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 sm:gap-3 h-full">
            <div className="rounded-xl bg-secondary/50 border border-border/50 p-2.5 sm:p-3 space-y-2 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Today</p>
              {['Take out trash ✓', 'Vacuum — in progress', 'Homework review'].map((t) => (
                <div key={t} className="text-[11px] sm:text-xs font-medium flex items-center gap-2 min-w-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
                  <span className="truncate">{t}</span>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-secondary/50 border border-border/50 p-2.5 sm:p-3 space-y-2 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Leaderboard</p>
              {[['Alex', '142', true], ['Sam', '98', false], ['Jordan', '76', false]].map(([name, pts, lead]) => (
                <div key={name as string} className="flex justify-between gap-2 text-[11px] sm:text-xs min-w-0">
                  <span className={cn('truncate', lead ? 'font-semibold text-amber-500' : '')}>{name as string}</span>
                  <span className="font-mono text-indigo-500 shrink-0">{pts as string}</span>
                </div>
              ))}
            </div>
            <div className="min-[360px]:col-span-2 rounded-xl bg-gradient-to-r from-indigo-500/10 to-violet-500/10 border border-indigo-500/20 p-2.5 sm:p-3 flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <p className="text-[10px] text-indigo-500 font-medium">3 members online</p>
                <p className="text-xs sm:text-sm font-semibold mt-0.5 truncate">Good evening, family 👋</p>
              </div>
              <div className="flex -space-x-2 shrink-0">
                {['A', 'S', 'J'].map((l) => (
                  <span key={l} className="h-8 w-8 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center ring-2 ring-background">{l}</span>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === 'chores' && (
          <div className="space-y-3">
            {[
              { title: 'Vacuum living room', pts: 25, status: 'Awaiting approval', color: 'border-amber-500/40 bg-amber-500/5' },
              { title: 'Load dishwasher', pts: 10, status: 'In progress', color: 'border-indigo-500/40 bg-indigo-500/5' },
              { title: 'Walk the dog', pts: 15, status: 'Done & rewarded', color: 'border-emerald-500/40 bg-emerald-500/5' },
            ].map((c) => (
              <div key={c.title} className={cn('rounded-xl border p-3', c.color)}>
                <div className="flex justify-between items-start gap-2">
                  <p className="text-sm font-semibold">{c.title}</p>
                  <span className="text-[10px] font-mono text-indigo-500 shrink-0">+{c.pts}</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">{c.status}</p>
              </div>
            ))}
          </div>
        )}
        {tab === 'meals' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-transparent p-4">
              <p className="text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">Cooking tonight</p>
              <p className="text-lg font-bold mt-1">Spaghetti bolognese</p>
              <p className="text-xs text-muted-foreground mt-1">Chef: Alex · 2 ingredients missing</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['Breakfast: Pancakes', 'Lunch: Leftovers', 'Snack: Fruit'].map((m) => (
                <div key={m} className="rounded-lg bg-secondary/50 border border-border/50 p-2.5 text-[11px] font-medium">{m}</div>
              ))}
            </div>
          </div>
        )}
        {tab === 'calendar' && (
          <div className="space-y-2">
            {[
              { time: 'Today · 4:30 PM', title: 'Dental checkup', color: '#6366f1' },
              { time: 'Thu · 6:00 PM', title: 'Soccer practice', color: '#10b981' },
              { time: 'Sat · All day', title: 'Grandma visit', color: '#f59e0b' },
            ].map((e) => (
              <div key={e.title} className="flex gap-3 rounded-xl bg-secondary/40 border border-border/50 p-3" style={{ borderLeftWidth: 3, borderLeftColor: e.color }}>
                <div>
                  <p className="text-[10px] font-medium" style={{ color: e.color }}>{e.time}</p>
                  <p className="text-sm font-semibold mt-0.5">{e.title}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === 'chat' && (
          <div className="space-y-2.5 flex flex-col justify-end h-full pb-2">
            <div className="rounded-2xl rounded-bl-md bg-secondary/70 px-3 py-2 max-w-[88%] text-xs">
              <span className="font-semibold text-indigo-500">Mom</span>
              <p className="mt-1 text-foreground/90">Can someone grab milk on the way home?</p>
            </div>
            <div className="rounded-2xl rounded-br-md bg-indigo-600 text-white px-3 py-2 max-w-[88%] ml-auto text-xs">
              <span className="font-semibold opacity-80">Alex</span>
              <p className="mt-1">On it — added to the grocery list ✓</p>
            </div>
            <div className="rounded-2xl rounded-bl-md bg-secondary/70 px-3 py-2 max-w-[88%] text-xs">
              <span className="font-semibold text-violet-500">Sam</span>
              <p className="mt-1">I'll cook pasta tonight 🍝</p>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

export function LandingView() {
  const supabase = createClient()
  const [previewTab, setPreviewTab] = useState<PreviewTab>('dashboard')
  const [stats, setStats] = useState({
    families: null as number | null,
    members: null as number | null,
    choresCompleted: null as number | null,
    listsCount: null as number | null,
  })
  const [loadingStats, setLoadingStats] = useState(true)
  const [openFaq, setOpenFaq] = useState<Set<string>>(new Set(['free']))
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('all')

  const visibleFaq = faqCategory === 'all' ? FAQ : FAQ.filter((item) => item.category === faqCategory)

  const toggleFaq = (id: string) => {
    setOpenFaq((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  useEffect(() => {
    async function fetchRealStats() {
      try {
        const [{ count: familiesCount }, { count: membersCount }, { count: choresCount }, { count: listsCount }] =
          await Promise.all([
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
    void fetchRealStats()
  }, [supabase])

  const fmt = (n: number | null) => {
    if (n === null) return '—'
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
    return n.toLocaleString()
  }

  return (
    <div className="min-h-screen w-full max-w-[100vw] bg-background text-foreground relative overflow-x-hidden selection:bg-indigo-500/20">
      <AmbientBackground />
      <div className="landing-grid-fade pointer-events-none fixed inset-0 z-0" aria-hidden />

      {/* Nav — fixed so it stays with you while scrolling */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <Link href="/" className="flex items-center gap-2 shrink-0 min-w-0">
            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25 shrink-0">
              <Home className="h-4 w-4" strokeWidth={2.25} />
            </div>
            <span className="font-semibold text-[15px] tracking-tight truncate">Homey</span>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#how" className="hover:text-foreground transition-colors">How it works</a>
            <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />
            <Link href="/login" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" className="text-muted-foreground">Sign in</Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="teal-btn-primary rounded-lg gap-1 h-8 sm:h-9 px-2.5 sm:px-4 text-xs sm:text-sm shadow-md shadow-indigo-500/20">
                <span className="hidden sm:inline">Get started</span>
                <span className="sm:hidden">Start</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="pt-14 sm:pt-16">
      {/* Hero */}
      <section className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-10 lg:pb-14 w-full min-w-0">
        <div className="grid lg:grid-cols-[1fr_1.05fr] gap-6 sm:gap-8 lg:gap-12 items-center w-full min-w-0">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4 sm:space-y-5 text-center lg:text-left min-w-0 w-full"
          >
            <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2 px-3 py-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/8 text-xs font-medium text-indigo-600 dark:text-indigo-400 max-w-full">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Free forever · No ads · Built for families</span>
            </div>

            <h1 className="landing-display font-semibold tracking-tight text-foreground w-full max-w-xl mx-auto lg:mx-0">
              The operating system for{' '}
              <span className="text-gradient">modern households.</span>
            </h1>

            <p className="text-base sm:text-lg lg:text-xl text-muted-foreground leading-relaxed w-full max-w-lg mx-auto lg:mx-0">
              Chores, calendars, groceries, meals, and family chat — one beautiful hub where everyone stays aligned.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <Link href="/register">
                <Button size="lg" className="w-full sm:w-auto teal-btn-primary h-12 px-8 rounded-xl gap-2 text-base shadow-lg shadow-indigo-500/25">
                  Create your household
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-12 px-8 rounded-xl border-border/80">
                  I have an invite code
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 sm:gap-x-6 gap-y-2 text-xs sm:text-sm text-muted-foreground pt-2 w-full">
              {[
                { icon: Shield, text: 'Private by default' },
                { icon: Zap, text: 'Live sync' },
                { icon: Bell, text: 'Push alerts' },
              ].map(({ icon: Icon, text }) => (
                <span key={text} className="inline-flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-indigo-500" />
                  {text}
                </span>
              ))}
            </div>
          </motion.div>

          {/* App preview */}
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="relative min-w-0 w-full max-w-full overflow-hidden"
          >
            <div className="absolute -inset-2 sm:-inset-4 bg-gradient-to-tr from-indigo-500/20 via-violet-500/10 to-transparent rounded-3xl blur-2xl pointer-events-none" />
            <div className="relative landing-preview-shell rounded-2xl border border-border/60 bg-card/80 backdrop-blur-sm shadow-2xl shadow-black/10 dark:shadow-black/40 overflow-hidden w-full max-w-full">
              <div className="flex items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-border/50 bg-secondary/30 min-w-0">
                <div className="flex gap-1.5 shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
                </div>
                <span className="text-[9px] sm:text-[10px] text-muted-foreground font-mono flex-1 text-center truncate min-w-0">homey.app — live preview</span>
              </div>
              <div className="flex gap-1 p-1.5 sm:p-2 border-b border-border/40 overflow-x-auto scrollbar-none max-w-full">
                {PREVIEW_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTab(t.id)}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-medium whitespace-nowrap shrink-0 transition-all',
                      previewTab === t.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/80'
                    )}
                  >
                    <t.icon className="h-3 w-3 shrink-0" />
                    {t.label}
                  </button>
                ))}
              </div>
              <PreviewPanel tab={previewTab} />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live stats */}
      <ScrollReveal y={24}>
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pb-10 sm:pb-12">
          <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border/50">
              {[
                { label: 'Households', value: stats.families },
                { label: 'Family members', value: stats.members },
                { label: 'Chores completed', value: stats.choresCompleted },
                { label: 'Shared lists', value: stats.listsCount },
              ].map((s) => (
                <div key={s.label} className="px-5 py-5 sm:py-6 text-center">
                  {loadingStats ? (
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-500" />
                  ) : (
                    <p className="text-3xl sm:text-4xl font-semibold font-mono tracking-tight">{fmt(s.value)}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-2 uppercase tracking-wider">{s.label}</p>
                </div>
              ))}
            </div>
            <p className="text-center text-[11px] text-muted-foreground py-3 border-t border-border/40 bg-secondary/20">
              Real numbers from households using Homey today
            </p>
          </div>
        </section>
      </ScrollReveal>

      {/* Pain → solution */}
      <ScrollReveal>
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-10 items-center">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-indigo-500">Why Homey</p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
                Stop running your home from five different apps.
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                Group chats for reminders. Notes for groceries. Calendar for events. Stickers for chores. It fragments fast — and someone always misses the message.
              </p>
              <ul className="space-y-3">
                {[
                  'One invite code brings the whole family in',
                  'Everyone sees the same lists, calendar, and tasks',
                  'Points and approvals make chores fair, not fights',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 h-5 w-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <ChevronRight className="h-3 w-3" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Before', items: ['3 WhatsApp groups', 'Lost paper lists', '“Who was supposed to…?”'], muted: true },
                { label: 'With Homey', items: ['One household hub', 'Live grocery sync', 'Clear chore ownership'], muted: false },
              ].map((col) => (
                <div
                  key={col.label}
                  className={cn(
                    'rounded-2xl border p-5 space-y-3',
                    col.muted ? 'border-border/50 bg-secondary/30 opacity-80' : 'border-indigo-500/30 bg-indigo-500/5 shadow-lg shadow-indigo-500/10'
                  )}
                >
                  <p className={cn('text-xs font-semibold uppercase tracking-wider', col.muted ? 'text-muted-foreground' : 'text-indigo-500')}>{col.label}</p>
                  {col.items.map((item) => (
                    <p key={item} className="text-sm font-medium">{item}</p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Bento features */}
      <ScrollReveal>
        <section id="features" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 scroll-mt-20">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-500">Features</p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">Everything your household needs</h2>
            <p className="text-muted-foreground">Purpose-built tools — not a generic task app with a family label slapped on.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-4 auto-rows-fr">
            {BENTO.map((f, i) => (
              <ScrollRevealItem key={f.title} index={i}>
                <div
                  className={cn(
                    'group h-full rounded-2xl border border-border/60 bg-card/50 backdrop-blur-sm p-6 flex flex-col transition-all duration-300 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/5',
                    `bg-gradient-to-br ${f.accent}`,
                    f.className
                  )}
                >
                  <div className={cn('h-11 w-11 rounded-xl flex items-center justify-center mb-4', f.iconClass)}>
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed flex-1">{f.desc}</p>
                </div>
              </ScrollRevealItem>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* How it works */}
      <ScrollReveal>
        <section id="how" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 scroll-mt-20">
          <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-secondary/50 via-card to-indigo-500/5 p-6 sm:p-8">
            <h2 className="text-2xl sm:text-3xl font-semibold text-center mb-6 sm:mb-8">Live in three steps</h2>
            <div className="grid md:grid-cols-3 gap-6 sm:gap-8 relative">
              <div className="hidden md:block absolute top-8 left-[20%] right-[20%] h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />
              {[
                { step: '01', title: 'Create or join', desc: 'Start a household as a parent, or enter a family invite code.', icon: Users },
                { step: '02', title: 'Set up your hub', desc: 'Add chores, plan meals, share lists, and put events on the calendar.', icon: CircleDot },
                { step: '03', title: 'Stay in sync', desc: 'Realtime updates, push notifications, and presence — everyone aligned.', icon: Zap },
              ].map((item) => (
                <div key={item.step} className="relative text-center space-y-4">
                  <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto ring-4 ring-background">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-mono font-semibold text-indigo-500">{item.step}</p>
                  <h3 className="font-semibold text-lg">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* FAQ */}
      <ScrollReveal>
        <section id="faq" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 scroll-mt-20">
          <div className="grid lg:grid-cols-[minmax(0,240px)_1fr] gap-8 lg:gap-10 items-start">
            <div className="lg:sticky lg:top-20 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-indigo-500">FAQ</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                Questions families ask
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Everything from setup to chores, meals, and privacy — filter by topic or browse all {FAQ.length} answers.
              </p>
              <div className="flex flex-wrap lg:flex-col gap-2 pt-1">
                {FAQ_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFaqCategory(cat.id)}
                    className={cn(
                      'inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left',
                      faqCategory === cat.id
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/25'
                        : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary border border-border/50'
                    )}
                  >
                    <cat.icon className="h-3.5 w-3.5 shrink-0" />
                    {cat.label}
                    {cat.id !== 'all' && (
                      <span className={cn('ml-auto hidden lg:inline text-[10px] font-mono', faqCategory === cat.id ? 'text-indigo-200' : 'text-muted-foreground/70')}>
                        {FAQ.filter((f) => f.category === cat.id).length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 items-start">
              {visibleFaq.map((item) => {
                const isOpen = openFaq.has(item.id)
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'rounded-xl border overflow-hidden transition-all duration-200',
                      isOpen
                        ? 'border-indigo-500/35 bg-indigo-500/[0.04] shadow-sm shadow-indigo-500/5'
                        : 'border-border/60 bg-card/50 hover:border-border hover:bg-card/70'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleFaq(item.id)}
                      className="w-full flex items-start justify-between gap-3 px-4 py-3.5 text-left"
                    >
                      <span className="text-[13px] font-medium leading-snug pr-1">{item.q}</span>
                      <span className={cn(
                        'mt-0.5 h-5 w-5 rounded-md flex items-center justify-center shrink-0 transition-colors',
                        isOpen ? 'bg-indigo-500 text-white' : 'bg-secondary text-muted-foreground'
                      )}>
                        {isOpen ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <p className="px-4 pb-3.5 text-[13px] text-muted-foreground leading-relaxed">{item.a}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* CTA */}
      <ScrollReveal y={32}>
        <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="relative rounded-3xl overflow-hidden border border-indigo-500/25 p-8 sm:p-10 text-center">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/90 via-violet-600/85 to-purple-700/90" />
            <div className="absolute inset-0 landing-cta-noise opacity-30" />
            <div className="relative space-y-6">
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Ready to run a calmer household?
              </h2>
              <p className="text-indigo-100 max-w-md mx-auto text-sm sm:text-base">
                Set up takes 30 seconds. Your family gets one link — chores, meals, lists, and chat included.
              </p>
              <Link href="/register">
                <Button size="lg" className="h-12 px-10 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 font-semibold gap-2 shadow-xl">
                  Get started free <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border/50 bg-secondary/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="space-y-3">
              <Link href="/" className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white">
                  <Home className="h-3.5 w-3.5" />
                </div>
                <span className="font-semibold">Homey</span>
              </Link>
              <p className="text-xs text-muted-foreground max-w-xs">The household hub for chores, meals, lists, calendar, and chat.</p>
            </div>
            <div className="flex gap-8 text-sm text-muted-foreground">
              <Link href="/login" className="hover:text-foreground transition-colors">Sign in</Link>
              <Link href="/register" className="hover:text-foreground transition-colors">Register</Link>
              <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            </div>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" /> © {new Date().getFullYear()} Homey
            </p>
          </div>
        </div>
      </footer>
      </div>
    </div>
  )
}
