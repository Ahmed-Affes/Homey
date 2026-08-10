'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  Sparkles,
  Users,
  Check,
  Search,
  Trash2,
  Tag,
} from 'lucide-react'
import { Event } from '@/types/database'

const COLOR_OPTIONS = [
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Cyan', value: '#06b6d4' },
]

export default function CalendarPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterPeriod, setFilterPeriod] = useState<string>('all')
  const [submitting, setSubmitting] = useState(false)

  // Form State
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [color, setColor] = useState('#a855f7')
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([])

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

    fetchEvents()
  }, [currentHousehold])

  async function fetchEvents() {
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('household_id', currentHousehold!.id)
        .order('start_time', { ascending: true })

      if (data) setEvents(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !startTime || !endTime || !currentHousehold || !userProfile) return
    setSubmitting(true)

    try {
      const { data: evt, error } = await supabase
        .from('events')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          description: description.trim() || null,
          start_time: new Date(startTime).toISOString(),
          end_time: new Date(endTime).toISOString(),
          location: location.trim() || null,
          color,
          created_by: userProfile.user_id,
        })
        .select()
        .single()

      if (error) throw error

      if (selectedParticipants.length > 0 && evt) {
        const rows = selectedParticipants.map((uId) => ({
          event_id: evt.id,
          user_id: uId,
        }))
        await supabase.from('event_participants').insert(rows)
      }

      toast.success('Calendar event added!')
      setTitle('')
      setDescription('')
      setStartTime('')
      setEndTime('')
      setLocation('')
      setColor('#a855f7')
      setSelectedParticipants([])
      setIsCreateOpen(false)
      fetchEvents()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create event')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteEvent = async (eventId: string) => {
    try {
      setEvents((prev) => prev.filter((e) => e.id !== eventId))
      await supabase.from('events').delete().eq('id', eventId)
      toast.success('Event deleted')
    } catch (err) {
      toast.error('Failed to delete event')
    }
  }

  const filteredEvents = events.filter((e) => {
    const matchesSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.description && e.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (e.location && e.location.toLowerCase().includes(searchQuery.toLowerCase()))

    if (!matchesSearch) return false

    const now = new Date()
    const evtDate = new Date(e.start_time)

    if (filterPeriod === 'today') {
      return evtDate.toDateString() === now.toDateString()
    }
    if (filterPeriod === 'upcoming') {
      return evtDate >= now
    }
    return true
  })

  return (
    <div className="space-y-8">
      {/* Header Clay Banner - Exactly matching Tasks styling */}
      <div className="clay-card-purple p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-300 animate-pulse" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-purple-300">Family Schedule</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">Shared Calendar</h1>
          <p className="text-slate-300 text-sm font-medium">Keep everyone aligned on appointments, trips, and events</p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger>
            <div className="clay-btn-primary bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-3 text-white font-extrabold rounded-2xl flex items-center gap-2 shadow-xl shadow-purple-600/30 text-sm cursor-pointer">
              <Plus className="h-5 w-5" /> Schedule Event
            </div>
          </DialogTrigger>
          <DialogContent className="clay-card bg-slate-900/95 border-slate-800 text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl backdrop-blur-2xl">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-badge">
                  <CalendarIcon className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-extrabold text-white">Add Calendar Event</DialogTitle>
                  <p className="text-xs text-slate-400 font-medium">Create an event for your household schedule</p>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleCreateEvent} className="space-y-4 pt-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Event Title</Label>
                <Input
                  required
                  placeholder="e.g. Family Dinner & Game Night"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-purple-500 font-medium text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Description (Optional)</Label>
                <Textarea
                  placeholder="e.g. Bring your favorite board games!"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl focus:border-purple-500 font-medium text-xs sm:text-sm min-h-16"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">Start Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-purple-500 font-medium text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">End Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-purple-500 font-medium text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Location (Optional)</Label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-purple-400" />
                  <Input
                    placeholder="e.g. Living Room / Local Restaurant"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="pl-10 bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-purple-500 font-medium text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Event Color Theme</Label>
                <div className="flex items-center gap-2 pt-1">
                  {COLOR_OPTIONS.map((c) => (
                    <div
                      key={c.value}
                      onClick={() => setColor(c.value)}
                      className={`h-8 w-8 rounded-xl cursor-pointer transition-all flex items-center justify-center ${
                        color === c.value ? 'ring-2 ring-white scale-110 clay-badge' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.name}
                    >
                      {color === c.value && <Check className="h-4 w-4 text-white" />}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-slate-300 font-bold">Participants</Label>
                <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto p-1.5 bg-slate-950/60 border border-slate-800 rounded-2xl">
                  {members.map((m) => {
                    const selected = selectedParticipants.includes(m.user_id)
                    return (
                      <div
                        key={m.id}
                        onClick={() => toggleParticipant(m.user_id)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all border ${
                          selected
                            ? 'bg-purple-600/30 border-purple-500 text-white font-bold'
                            : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <Avatar className="h-7 w-7 clay-pill shrink-0">
                          <AvatarImage src={m.avatar_url || ''} />
                          <AvatarFallback className="bg-purple-600 text-white text-[10px] font-bold">
                            {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs truncate">{m.full_name}</span>
                        {selected && <Check className="h-3.5 w-3.5 text-purple-400 ml-auto shrink-0" />}
                      </div>
                    )
                  })}
                </div>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full h-12 clay-btn-primary bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-purple-600/30 mt-2"
              >
                {submitting ? 'Scheduling...' : 'Add Event to Calendar'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search and Filter Toolbar - Exactly matching Tasks styling */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search events or locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-slate-900/80 border-slate-800 text-white rounded-2xl focus:border-purple-500 text-xs sm:text-sm font-medium"
          />
        </div>

        <Tabs value={filterPeriod} onValueChange={setFilterPeriod} className="w-full sm:w-auto">
          <TabsList className="bg-slate-900/80 border border-slate-800 p-1.5 rounded-2xl flex items-center gap-2 w-full sm:w-auto text-xs font-bold h-auto">
            <TabsTrigger value="all" className="rounded-xl px-4 py-2 data-[state=active]:bg-purple-600 data-[state=active]:text-white">All Events</TabsTrigger>
            <TabsTrigger value="upcoming" className="rounded-xl px-4 py-2 data-[state=active]:bg-purple-600 data-[state=active]:text-white">Upcoming</TabsTrigger>
            <TabsTrigger value="today" className="rounded-xl px-4 py-2 data-[state=active]:bg-purple-600 data-[state=active]:text-white">Today</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Events Grid - Exactly matching Tasks cards */}
      {loading ? (
        <div className="text-center py-12 text-slate-400 font-medium">Loading events...</div>
      ) : filteredEvents.length === 0 ? (
        <div className="clay-card p-12 text-center text-slate-400 space-y-3">
          <CalendarIcon className="h-12 w-12 mx-auto text-slate-600" />
          <h3 className="font-extrabold text-lg text-white">No events found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
            There are no events matching your search or filters. Click &quot;Schedule Event&quot; above to create one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEvents.map((evt) => (
            <Card key={evt.id} className="clay-card p-5 border-slate-800 hover:border-purple-500/40 transition-all space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Badge className="clay-badge text-[10px] uppercase bg-slate-900 text-purple-300 border-purple-500/30 font-bold px-2.5 py-0.5 flex items-center gap-1.5">
                      <div className="h-2 w-2 rounded-full clay-badge" style={{ backgroundColor: evt.color || '#a855f7' }} />
                      {new Date(evt.start_time).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                    </Badge>
                  </div>

                  <h3 className="font-extrabold text-lg text-white">{evt.title}</h3>
                  {evt.description && <p className="text-xs text-slate-300 leading-relaxed">{evt.description}</p>}
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteEvent(evt.id)}
                  className="h-8 w-8 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-xl shrink-0"
                  title="Delete event"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-purple-400" />
                  <span>
                    {new Date(evt.start_time).toLocaleTimeString([], { timeStyle: 'short' })} - {new Date(evt.end_time).toLocaleTimeString([], { timeStyle: 'short' })}
                  </span>
                </div>

                {evt.location && (
                  <div className="flex items-center gap-1.5 text-indigo-300 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-indigo-400" />
                    <span>{evt.location}</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
