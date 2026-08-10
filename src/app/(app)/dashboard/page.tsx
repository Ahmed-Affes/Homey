'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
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
  AlertCircle,
  Home,
} from 'lucide-react'
import { Task, Event, List } from '@/types/database'

export default function DashboardPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, setCurrentHousehold, members } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [lists, setLists] = useState<List[]>([])
  const [loading, setLoading] = useState(true)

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
        // Fetch top 5 tasks
        const { data: taskData } = await supabase
          .from('tasks')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .order('created_at', { ascending: false })
          .limit(5)

        if (taskData) setTasks(taskData)

        // Fetch upcoming events
        const { data: eventData } = await supabase
          .from('events')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .order('start_time', { ascending: true })
          .limit(4)

        if (eventData) setEvents(eventData)

        // Fetch lists
        const { data: listData } = await supabase
          .from('lists')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .limit(4)

        if (listData) setLists(listData)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadDashboardData()
  }, [currentHousehold])

  const handleCreateHousehold = async () => {
    if (!newHouseholdName.trim() || !userProfile) return
    try {
      // Insert household
      const { data: house, error: houseErr } = await supabase
        .from('households')
        .insert({
          name: newHouseholdName.trim(),
          owner_id: userProfile.id,
        })
        .select()
        .single()

      if (houseErr) throw houseErr

      // Add to household_members
      await supabase.from('household_members').insert({
        household_id: house.id,
        user_id: userProfile.user_id,
        role: 'owner',
      })

      // Update profile
      await supabase
        .from('profiles')
        .update({ household_id: house.id, role: 'owner' })
        .eq('user_id', userProfile.user_id)

      setCurrentHousehold(house)
      toast.success(`Created "${house.name}"!`)
      setIsCreateOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create household')
    }
  }

  const handleJoinHousehold = async () => {
    if (!joinCode.trim() || !userProfile) return
    try {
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
        user_id: userProfile.user_id,
        role: 'member',
      })

      await supabase
        .from('profiles')
        .update({ household_id: house.id, role: 'member' })
        .eq('user_id', userProfile.user_id)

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

  // If user has no household, render Onboarding Cards
  if (!currentHousehold && !loading) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-8">
        <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
          <Home className="h-8 w-8 text-white" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-white">Welcome to Homey, {userProfile?.full_name}!</h1>
          <p className="text-slate-400 text-sm max-w-md mx-auto">
            To get started, create a new household for your family or enter an invite code from an existing household.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <Card className="bg-slate-900 border-slate-800 text-slate-100 p-6 flex flex-col items-center justify-between text-center rounded-2xl hover:border-indigo-500/50 transition-all">
            <div className="space-y-3">
              <div className="h-12 w-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto">
                <Plus className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-lg text-white">Create Household</h3>
              <p className="text-xs text-slate-400">Start a new family hub as the household owner.</p>
            </div>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger>
                <div className="w-full mt-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl py-2 px-4 cursor-pointer text-sm">
                  Create New
                </div>
              </DialogTrigger>
              <DialogContent className="bg-slate-900 border-slate-800 text-white">
                <DialogHeader>
                  <DialogTitle>Create Household</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <Input
                    placeholder="Household Name (e.g. The Morgan Family)"
                    value={newHouseholdName}
                    onChange={(e) => setNewHouseholdName(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-white"
                  />
                  <Button onClick={handleCreateHousehold} className="w-full bg-indigo-600 hover:bg-indigo-500">
                    Create Household
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </Card>

          <Card className="bg-slate-900 border-slate-800 text-slate-100 p-6 flex flex-col items-center justify-between text-center rounded-2xl hover:border-purple-500/50 transition-all">
            <div className="space-y-3">
              <div className="h-12 w-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mx-auto">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-lg text-white">Join Household</h3>
              <p className="text-xs text-slate-400">Enter your family&apos;s 8-character invite code.</p>
            </div>
            <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
              <DialogTrigger>
                <div className="w-full mt-6 border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-xl py-2 px-4 cursor-pointer text-sm font-semibold">
                  Enter Code
                </div>
              </DialogTrigger>
              <DialogContent className="bg-slate-900 border-slate-800 text-white">
                <DialogHeader>
                  <DialogTitle>Join Household</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <Input
                    placeholder="8-character invite code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-white font-mono"
                  />
                  <Button onClick={handleJoinHousehold} className="w-full bg-purple-600 hover:bg-purple-500">
                    Join Household
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-900/80 via-purple-900/60 to-slate-900 border border-indigo-500/20 p-6 md:p-8 shadow-2xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                {currentHousehold?.name}
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white">
              Hello, {userProfile?.full_name?.split(' ')[0] || 'Family'}!
            </h1>
            <p className="text-slate-300 text-sm">
              Here is your household overview for today.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-800 p-3 rounded-2xl backdrop-blur-md">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Invite Code</span>
              <span className="text-sm font-mono font-bold text-indigo-300">{currentHousehold?.invite_code}</span>
            </div>
            <Button size="icon" variant="ghost" onClick={copyInviteCode} className="h-8 w-8 text-slate-300 hover:text-white hover:bg-slate-800">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Action Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link href="/tasks">
          <Card className="p-4 bg-slate-900/80 border-slate-800 hover:border-indigo-500/50 transition-all rounded-2xl group cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckSquare className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-200">New Task</span>
          </Card>
        </Link>

        <Link href="/calendar">
          <Card className="p-4 bg-slate-900/80 border-slate-800 hover:border-purple-500/50 transition-all rounded-2xl group cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-10 w-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-200">Add Event</span>
          </Card>
        </Link>

        <Link href="/lists">
          <Card className="p-4 bg-slate-900/80 border-slate-800 hover:border-pink-500/50 transition-all rounded-2xl group cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-10 w-10 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <ListTodo className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-200">Shopping List</span>
          </Card>
        </Link>

        <Link href="/chat">
          <Card className="p-4 bg-slate-900/80 border-slate-800 hover:border-cyan-500/50 transition-all rounded-2xl group cursor-pointer flex flex-col items-center text-center gap-2">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <MessageSquare className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-200">Family Chat</span>
          </Card>
        </Link>
      </div>

      {/* Main Grid Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Tasks Overview (2 Cols) */}
        <div className="md:col-span-2 space-y-6">
          <Card className="bg-slate-900/90 border-slate-800 p-6 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                  <CheckSquare className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-white">Recent Chores & Tasks</h3>
                  <p className="text-xs text-slate-400">Track and mark tasks complete</p>
                </div>
              </div>
              <Link href="/tasks">
                <Button variant="ghost" size="sm" className="text-xs text-indigo-400 hover:text-indigo-300">
                  View All
                </Button>
              </Link>
            </div>

            {tasks.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-3">
                <CheckCircle2 className="h-10 w-10 mx-auto text-slate-600" />
                <p className="text-sm">No tasks created yet for this household.</p>
                <Link href="/tasks">
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl">
                    Create Task
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-3 w-3 rounded-full bg-indigo-500" />
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-white">{task.title}</span>
                        {task.due_date && (
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Due {new Date(task.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] capitalize border-slate-700 text-slate-300">
                        {task.priority}
                      </Badge>
                      <Badge className="text-[10px] capitalize bg-indigo-950 text-indigo-300 border border-indigo-800">
                        {task.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Upcoming Events */}
          <Card className="bg-slate-900/90 border-slate-800 p-6 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                  <CalendarIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-white">Upcoming Events</h3>
                  <p className="text-xs text-slate-400">Family calendar schedule</p>
                </div>
              </div>
              <Link href="/calendar">
                <Button variant="ghost" size="sm" className="text-xs text-purple-400 hover:text-purple-300">
                  Full Calendar
                </Button>
              </Link>
            </div>

            {events.length === 0 ? (
              <div className="py-8 text-center text-slate-500">
                <p className="text-sm">No upcoming calendar events.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {events.map((evt) => (
                  <div key={evt.id} className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-white truncate">{evt.title}</span>
                      <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: evt.color || '#6366f1' }} />
                    </div>
                    <span className="text-xs text-slate-400 block">
                      {new Date(evt.start_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar Members & Lists (1 Col) */}
        <div className="space-y-6">
          {/* Members */}
          <Card className="bg-slate-900/90 border-slate-800 p-6 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-400" /> Family Members ({members.length})
              </h3>
              <Link href="/family">
                <Button variant="ghost" size="sm" className="text-xs text-slate-400 hover:text-white">
                  Manage
                </Button>
              </Link>
            </div>
            <div className="space-y-3">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-950/40">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={m.avatar_url || ''} />
                      <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                        {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-slate-200">{m.full_name}</span>
                      <span className="text-[10px] text-indigo-400 capitalize">{m.role}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Quick Lists */}
          <Card className="bg-slate-900/90 border-slate-800 p-6 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-pink-400" /> Household Lists
              </h3>
              <Link href="/lists">
                <Button variant="ghost" size="sm" className="text-xs text-pink-400 hover:text-pink-300">
                  View Lists
                </Button>
              </Link>
            </div>
            {lists.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No lists created yet.</p>
            ) : (
              <div className="space-y-2">
                {lists.map((l) => (
                  <Link key={l.id} href={`/lists/${l.id}`}>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-pink-500/40 transition-all flex items-center justify-between text-xs text-slate-200">
                      <span className="font-medium">{l.title}</span>
                      <Badge variant="outline" className="text-[10px] capitalize border-slate-700">
                        {l.type}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
