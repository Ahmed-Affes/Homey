'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  CheckSquare,
  Calendar as CalendarIcon,
  MessageSquare,
  ListTodo,
  Plus,
  Users,
  Copy,
  Sparkles,
  Clock,
  CheckCircle2,
  Home,
  Award,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react'
import { Task, Event, List } from '@/types/database'

export default function DashboardPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, setCurrentHousehold, members, setUserProfile } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [lists, setLists] = useState<List[]>([])
  const [loading, setLoading] = useState(true)
  const [userPoints, setUserPoints] = useState(0)

  // Create / Join household state
  const [newHouseholdName, setNewHouseholdName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isJoinOpen, setIsJoinOpen] = useState(false)

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

    async function loadDashboardData() {
      try {
        const { data: taskData } = await supabase
          .from('tasks')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .order('created_at', { ascending: false })
          .limit(5)

        if (taskData) setTasks(taskData)

        const { data: eventData } = await supabase
          .from('events')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .order('start_time', { ascending: true })
          .limit(4)

        if (eventData) setEvents(eventData)

        const { data: listData } = await supabase
          .from('lists')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .limit(4)

        if (listData) setLists(listData)

        if (userProfile) {
          const { data: pts } = await supabase
            .from('points_transactions')
            .select('points')
            .eq('user_id', userProfile.user_id)
          if (pts) {
            setUserPoints(pts.reduce((acc, curr) => acc + curr.points, 0))
          }
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadDashboardData()
  }, [currentHousehold, userProfile])

  const handleCreateHousehold = async () => {
    if (!newHouseholdName.trim()) return
    try {
      const { data: { user }, error: userErr } = await supabase.auth.getUser()
      if (userErr || !user) {
        toast.error('You must be signed in to create a household')
        return
      }

      // Ensure profile row exists in public.profiles table
      let profile = userProfile
      if (!profile) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
        if (prof) {
          profile = prof
          setUserProfile(prof)
        } else {
          // Upsert profile
          const { data: newProf } = await supabase
            .from('profiles')
            .upsert({
              user_id: user.id,
              full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Owner',
              role: 'owner',
            }, { onConflict: 'user_id' })
            .select()
            .single()

          if (newProf) {
            profile = newProf
            setUserProfile(newProf)
          }
        }
      }

      // Generate UUID and 8-character invite code client-side to separate INSERT from SELECT RLS check
      const householdId = crypto.randomUUID()
      const inviteCode = Math.random().toString(36).substring(2, 10)

      // Step 1: Insert household row (pure insert, no combined select)
      const { error: houseErr } = await supabase
        .from('households')
        .insert({
          id: householdId,
          name: newHouseholdName.trim(),
          invite_code: inviteCode,
          owner_id: profile?.id || null,
        })

      if (houseErr) {
        toast.error(`Household creation error: ${houseErr.message}`)
        return
      }

      // Step 2: Add creator to household_members as owner
      await supabase.from('household_members').insert({
        household_id: householdId,
        user_id: user.id,
        role: 'owner',
      })

      // Step 3: Update profile household_id
      await supabase
        .from('profiles')
        .update({ household_id: householdId, role: 'owner' })
        .eq('user_id', user.id)

      // Step 4: Now fetch the created household (user is now a verified member!)
      const { data: house } = await supabase
        .from('households')
        .select('*')
        .eq('id', householdId)
        .single()

      const finalHousehold = house || {
        id: householdId,
        name: newHouseholdName.trim(),
        invite_code: inviteCode,
        owner_id: profile?.id || null,
        created_at: new Date().toISOString(),
      }

      setCurrentHousehold(finalHousehold)
      toast.success(`Created "${finalHousehold.name}"!`)
      setIsCreateOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create household')
    }
  }

  const handleJoinHousehold = async () => {
    if (!joinCode.trim()) return
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        toast.error('You must be signed in to join a household')
        return
      }

      const { data: house, error: findErr } = await supabase
        .from('households')
        .select('*')
        .eq('invite_code', joinCode.trim())
        .single()

      if (findErr || !house) {
        toast.error('Invalid invite code')
        return
      }

      await supabase.from('household_members').insert({
        household_id: house.id,
        user_id: user.id,
        role: 'member',
      })

      await supabase
        .from('profiles')
        .update({ household_id: house.id, role: 'member' })
        .eq('user_id', user.id)

      setCurrentHousehold(house)
      toast.success(`Joined "${house.name}"!`)
      setIsJoinOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to join household')
    }
  }

  const copyInviteCode = () => {
    if (currentHousehold?.invite_code) {
      navigator.clipboard.writeText(currentHousehold.invite_code)
      toast.success('Invite code copied to clipboard!')
    }
  }

  const copyInviteLink = () => {
    if (currentHousehold?.invite_code) {
      const link = `${window.location.origin}/invite/${currentHousehold.invite_code}`
      navigator.clipboard.writeText(link)
      toast.success('Invite link copied to clipboard!')
    }
  }

  if (!currentHousehold && !loading) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-8">
        <div className="mx-auto h-20 w-20 rounded-3xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center clay-badge shadow-2xl shadow-indigo-500/40">
          <Home className="h-10 w-10 text-white" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-white">Welcome to Homey, {userProfile?.full_name || 'Friend'}!</h1>
          <p className="text-slate-400 text-sm max-w-md mx-auto">
            To get started, create a new household for your family or enter an invite code from an existing household.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="clay-card p-6 flex flex-col items-center justify-between text-center space-y-4">
            <div className="space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto clay-pill">
                <Plus className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-lg text-white">Create Household</h3>
              <p className="text-xs text-slate-400">Start a new family hub as the household owner.</p>
            </div>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger>
                <div className="clay-btn-primary px-6 py-2.5 text-white font-bold text-sm cursor-pointer w-full mt-4">
                  Create New
                </div>
              </DialogTrigger>
              <DialogContent className="clay-card bg-slate-900 border-slate-800 text-white">
                <DialogHeader>
                  <DialogTitle>Create Household</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <Input
                    placeholder="Household Name (e.g. The Morgan Family)"
                    value={newHouseholdName}
                    onChange={(e) => setNewHouseholdName(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-white rounded-xl"
                  />
                  <Button onClick={handleCreateHousehold} className="clay-btn-primary w-full font-bold">
                    Create Household
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="clay-card p-6 flex flex-col items-center justify-between text-center space-y-4">
            <div className="space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center mx-auto clay-pill">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-lg text-white">Join Household</h3>
              <p className="text-xs text-slate-400">Enter your family&apos;s 8-character invite code.</p>
            </div>
            <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
              <DialogTrigger>
                <div className="clay-btn-secondary px-6 py-2.5 text-slate-200 font-bold text-sm cursor-pointer w-full mt-4">
                  Enter Code
                </div>
              </DialogTrigger>
              <DialogContent className="clay-card bg-slate-900 border-slate-800 text-white">
                <DialogHeader>
                  <DialogTitle>Join Household</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <Input
                    placeholder="8-character invite code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-white font-mono rounded-xl"
                  />
                  <Button onClick={handleJoinHousehold} className="clay-btn-primary w-full font-bold">
                    Join Household
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Clay Hero Header */}
      <div className="clay-card-indigo p-6 md:p-8 relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-300 animate-pulse" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                {currentHousehold?.name}
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white">
              Hello, {userProfile?.full_name?.split(' ')[0] || 'Family'}!
            </h1>
            <p className="text-slate-300 text-sm font-medium">
              Here is your family operating system overview for today.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 clay-card bg-slate-950/70 p-3 rounded-2xl">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-bold">Earned Points</span>
                <span className="text-sm font-extrabold text-amber-400 flex items-center gap-1">
                  <Award className="h-4 w-4" /> {userPoints} pts
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 clay-card bg-slate-950/70 p-3 rounded-2xl">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-bold">Invite Code</span>
                <span className="text-sm font-mono font-extrabold text-indigo-300">{currentHousehold?.invite_code}</span>
              </div>
              <Button size="icon" variant="ghost" onClick={copyInviteCode} className="h-8 w-8 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl" title="Copy Code">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* New User Getting Started Onboarding Banner */}
      <div className="clay-card p-6 border-indigo-500/30 bg-gradient-to-r from-slate-900/90 via-indigo-950/40 to-slate-900/90">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-indigo-400" />
            <h3 className="font-extrabold text-base text-white">Quick Start Checklist for New Users</h3>
          </div>
          <Badge className="clay-badge bg-indigo-950 text-indigo-300 border-indigo-500/40 text-[10px] uppercase font-bold">
            Step-by-Step
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-emerald-500/30 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">1. Join Household</span>
              <span className="text-[10px] text-emerald-300 font-medium">Completed</span>
            </div>
          </div>

          <div
            onClick={copyInviteLink}
            className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-indigo-500/50 cursor-pointer flex items-center gap-3 transition-all group"
          >
            <Users className="h-5 w-5 text-indigo-400 shrink-0 group-hover:scale-110 transition-transform" />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white group-hover:text-indigo-300">2. Invite Family</span>
              <span className="text-[10px] text-slate-400 font-medium">Click to copy link</span>
            </div>
          </div>

          <Link href="/tasks">
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-purple-500/50 cursor-pointer flex items-center gap-3 transition-all group">
              <CheckSquare className="h-5 w-5 text-purple-400 shrink-0 group-hover:scale-110 transition-transform" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white group-hover:text-purple-300">3. Add Chores</span>
                <span className="text-[10px] text-slate-400 font-medium">Assign tasks & points</span>
              </div>
            </div>
          </Link>

          <Link href="/calendar">
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-pink-500/50 cursor-pointer flex items-center gap-3 transition-all group">
              <CalendarIcon className="h-5 w-5 text-pink-400 shrink-0 group-hover:scale-110 transition-transform" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white group-hover:text-pink-300">4. Schedule Events</span>
                <span className="text-[10px] text-slate-400 font-medium">Add calendar events</span>
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* Quick Action Clay Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link href="/tasks">
          <div className="clay-card p-4 hover:scale-[1.03] transition-all cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill">
              <CheckSquare className="h-6 w-6" />
            </div>
            <span className="text-xs font-bold text-white">New Task</span>
          </div>
        </Link>

        <Link href="/calendar">
          <div className="clay-card p-4 hover:scale-[1.03] transition-all cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-12 w-12 rounded-2xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-pill">
              <CalendarIcon className="h-6 w-6" />
            </div>
            <span className="text-xs font-bold text-white">Add Event</span>
          </div>
        </Link>

        <Link href="/lists">
          <div className="clay-card p-4 hover:scale-[1.03] transition-all cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-12 w-12 rounded-2xl bg-pink-500/20 text-pink-300 flex items-center justify-center clay-pill">
              <ListTodo className="h-6 w-6" />
            </div>
            <span className="text-xs font-bold text-white">Shopping List</span>
          </div>
        </Link>

        <Link href="/chat">
          <div className="clay-card p-4 hover:scale-[1.03] transition-all cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-12 w-12 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center clay-pill">
              <MessageSquare className="h-6 w-6" />
            </div>
            <span className="text-xs font-bold text-white">Family Chat</span>
          </div>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Tasks Overview (2 Cols) */}
        <div className="md:col-span-2 space-y-6">
          <div className="clay-card p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill">
                  <CheckSquare className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-white">Recent Chores & Tasks</h3>
                  <p className="text-xs text-slate-400">Track and mark tasks complete</p>
                </div>
              </div>
              <Link href="/tasks">
                <Button variant="ghost" size="sm" className="text-xs text-indigo-400 hover:text-indigo-300 font-bold">
                  View All
                </Button>
              </Link>
            </div>

            {tasks.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-3">
                <CheckCircle2 className="h-10 w-10 mx-auto text-slate-600" />
                <p className="text-sm">No tasks created yet for this household.</p>
                <Link href="/tasks">
                  <Button size="sm" className="clay-btn-primary text-white text-xs font-bold">
                    Create Task
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between p-4 rounded-2xl bg-slate-950/50 border border-slate-800/80 hover:border-slate-700 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full bg-indigo-500 clay-badge" />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-white">{task.title}</span>
                        {task.due_date && (
                          <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                            <Clock className="h-3 w-3 text-indigo-400" /> Due {new Date(task.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] capitalize border-slate-700 text-slate-300 font-bold">
                        {task.priority}
                      </Badge>
                      <Badge className="clay-badge text-[10px] capitalize bg-indigo-950 text-indigo-300 border-indigo-800 font-bold">
                        {task.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Events */}
          <div className="clay-card p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-pill">
                  <CalendarIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-white">Upcoming Events</h3>
                  <p className="text-xs text-slate-400">Family schedule</p>
                </div>
              </div>
              <Link href="/calendar">
                <Button variant="ghost" size="sm" className="text-xs text-purple-400 hover:text-purple-300 font-bold">
                  Full Calendar
                </Button>
              </Link>
            </div>

            {events.length === 0 ? (
              <div className="py-8 text-center text-slate-500">
                <p className="text-sm font-medium">No upcoming calendar events.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {events.map((evt) => (
                  <div key={evt.id} className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-white truncate">{evt.title}</span>
                      <div className="h-3 w-3 rounded-full clay-badge" style={{ backgroundColor: evt.color || '#6366f1' }} />
                    </div>
                    <span className="text-xs text-slate-400 font-medium block">
                      {new Date(evt.start_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Members & Lists (1 Col) */}
        <div className="space-y-6">
          {/* Members Clay Card */}
          <div className="clay-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-400" /> Family ({members.length})
              </h3>
              <Link href="/family">
                <Button variant="ghost" size="sm" className="text-xs text-slate-400 hover:text-white font-bold">
                  Manage
                </Button>
              </Link>
            </div>
            <div className="space-y-3">
              {members.map((m) => (
                <Link key={m.id} href={`/profile/${m.user_id}`}>
                  <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-950/40 border border-slate-800/50 hover:border-indigo-500/40 transition-all cursor-pointer group">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 clay-pill">
                        <AvatarImage src={m.avatar_url || ''} />
                        <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                          {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-200 group-hover:text-indigo-300">{m.full_name}</span>
                        <span className="text-[10px] text-indigo-400 font-semibold capitalize">{m.role}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Quick Lists Clay Card */}
          <div className="clay-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-pink-400" /> Lists
              </h3>
              <Link href="/lists">
                <Button variant="ghost" size="sm" className="text-xs text-pink-400 hover:text-pink-300 font-bold">
                  View Lists
                </Button>
              </Link>
            </div>
            {lists.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4 font-medium">No lists created yet.</p>
            ) : (
              <div className="space-y-2">
                {lists.map((l) => (
                  <Link key={l.id} href={`/lists/${l.id}`}>
                    <div className="p-3.5 rounded-2xl bg-slate-950/50 border border-slate-800 hover:border-pink-500/50 transition-all flex items-center justify-between text-xs text-slate-200">
                      <span className="font-bold">{l.title}</span>
                      <Badge variant="outline" className="text-[10px] capitalize border-slate-700 font-bold">
                        {l.type}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
