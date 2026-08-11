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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  Edit2,
  CalendarDays,
  ListFilter,
  ExternalLink,
  Eye,
  TrendingUp,
} from 'lucide-react'
import { Event } from '@/types/database'

const COLOR_OPTIONS = [
  { name: 'Teal', value: '#0d9488' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Rose', value: '#f43f5e' },
]

export default function CalendarPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  // Edit Event State
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)

  // Detail View State
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [filterPeriod, setFilterPeriod] = useState<string>('all')
  const [showAll, setShowAll] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Form State (Create & Edit)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [color, setColor] = useState('#0d9488')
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
    if (!title.trim() || !startTime || !currentHousehold || !userProfile) return
    setSubmitting(true)

    try {
      const { data: evt, error: evtErr } = await supabase
        .from('events')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          description: description.trim() || null,
          start_time: new Date(startTime).toISOString(),
          end_time: endTime ? new Date(endTime).toISOString() : null,
          location: location.trim() || null,
          color,
          created_by: userProfile.user_id,
        })
        .select()
        .single()

      if (evtErr) throw evtErr

      if (evt && selectedParticipants.length > 0) {
        const rows = selectedParticipants.map((uId) => ({
          event_id: evt.id,
          user_id: uId,
          status: 'accepted',
        }))
        await supabase.from('event_participants').insert(rows)
      }

      toast.success('Event added to calendar!')
      resetForm()
      setIsCreateOpen(false)
      fetchEvents()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create event')
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenEdit = (evt: Event) => {
    setEditingEvent(evt)
    setTitle(evt.title)
    setDescription(evt.description || '')
    setStartTime(evt.start_time ? new Date(evt.start_time).toISOString().slice(0, 16) : '')
    setEndTime(evt.end_time ? new Date(evt.end_time).toISOString().slice(0, 16) : '')
    setLocation(evt.location || '')
    setColor(evt.color || '#0d9488')
    setIsEditOpen(true)
  }

  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEvent || !title.trim() || !startTime) return
    setSubmitting(true)

    try {
      const { error } = await supabase
        .from('events')
        .update({
          title: title.trim(),
          description: description.trim() || null,
          start_time: new Date(startTime).toISOString(),
          end_time: endTime ? new Date(endTime).toISOString() : null,
          location: location.trim() || null,
          color,
        })
        .eq('id', editingEvent.id)

      if (error) throw error

      toast.success('Event updated successfully!')
      resetForm()
      setIsEditOpen(false)
      fetchEvents()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update event')
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenDetail = (evt: Event) => {
    setSelectedEvent(evt)
    setIsDetailOpen(true)
  }

  const handleDeleteEvent = async (eventId: string) => {
    try {
      const { error } = await supabase.from('events').delete().eq('id', eventId)
      if (error) throw error
      setEvents((prev) => prev.filter((e) => e.id !== eventId))
      if (selectedEvent?.id === eventId) setIsDetailOpen(false)
      toast.success('Event deleted')
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete event')
    }
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setStartTime('')
    setEndTime('')
    setLocation('')
    setColor('#0d9488')
    setSelectedParticipants([])
    setEditingEvent(null)
  }

  const now = new Date()
  const todayCount = events.filter((e) => new Date(e.start_time).toDateString() === now.toDateString()).length
  const upcomingCount = events.filter((e) => new Date(e.start_time) >= now).length

  const filteredEvents = events.filter((evt) => {
    const matchesSearch = evt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (evt.description && evt.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (evt.location && evt.location.toLowerCase().includes(searchQuery.toLowerCase()))

    if (!matchesSearch) return false

    const evtDate = new Date(evt.start_time)

    if (filterPeriod === 'upcoming') return evtDate >= now
    if (filterPeriod === 'today') return evtDate.toDateString() === now.toDateString()
    return true
  })

  // Max 4 view cap
  const displayedEvents = showAll ? filteredEvents : filteredEvents.slice(0, 4)

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Studio Header Banner (Vibrant Light Mode & Dark Mode with pure Teal accents) */}
      <div className="studio-panel ambient-glow-bg p-6 md:p-8 border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-white shadow-xl rounded-3xl relative overflow-hidden bg-white/80 dark:bg-slate-900/80">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-500 dark:text-indigo-400 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400">
                LIVE HOUSEHOLD SCHEDULE
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">Shared Calendar</h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm font-medium">
              Keep everyone aligned on appointments, trips, and events in real time
            </p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) resetForm() }}>
            <DialogTrigger>
              <div className="teal-btn-primary px-6 py-3 text-white font-black text-xs md:text-sm cursor-pointer rounded-2xl flex items-center gap-2 shadow-xl hover:scale-[1.02] transition-transform">
                <Plus className="h-5 w-5" /> Add Event
              </div>
            </DialogTrigger>
            <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
                    <CalendarIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">Add Calendar Event</DialogTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Schedule appointments, family trips, or doctor visits</p>
                  </div>
                </div>
              </DialogHeader>

              <form onSubmit={handleCreateEvent} className="space-y-4 pt-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Event Title</Label>
                  <Input
                    required
                    placeholder="e.g. Dentist Appointment / Family Picnic"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Start Date & Time</Label>
                    <Input
                      required
                      type="datetime-local"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">End Date & Time</Label>
                    <Input
                      type="datetime-local"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Location (Optional)</Label>
                  <Input
                    placeholder="e.g. City Dental Clinic / Community Park"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Description / Notes</Label>
                  <Textarea
                    placeholder="Add details, packing notes, or instructions..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl font-medium text-xs sm:text-sm min-h-[80px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Color Category</Label>
                  <div className="flex items-center gap-2">
                    {COLOR_OPTIONS.map((c) => (
                      <div
                        key={c.value}
                        onClick={() => setColor(c.value)}
                        className={`h-7 w-7 rounded-full cursor-pointer transition-transform border-2 ${
                          color === c.value ? 'scale-110 border-slate-900 dark:border-white shadow-md' : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.value }}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Participating Members</Label>
                  <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {members.map((m) => {
                      const selected = selectedParticipants.includes(m.user_id)
                      return (
                        <div
                          key={m.id}
                          onClick={() => toggleParticipant(m.user_id)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all border ${
                            selected
                              ? 'bg-indigo-500/10 border-indigo-500 text-teal-900 dark:text-white font-bold'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={m.avatar_url || ''} />
                            <AvatarFallback className="bg-indigo-600 text-white text-[10px] font-bold">
                              {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs truncate">{m.full_name}</span>
                          {selected && <Check className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 ml-auto shrink-0" />}
                        </div>
                      )
                    })}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-lg mt-2"
                >
                  {submitting ? 'Saving Event...' : 'Save Calendar Event'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-transparent border border-indigo-500/30 text-slate-900 dark:text-white shadow-md space-y-1">
          <span className="text-[11px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-wider block">TOTAL EVENTS</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{events.length}</div>
          <span className="text-[10px] text-indigo-600 dark:text-indigo-300 font-medium block font-mono">Scheduled in database</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">EVENTS TODAY</span>
          <div className="text-3xl font-black text-indigo-500 dark:text-indigo-400 font-mono">{todayCount}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Happen today</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">UPCOMING</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{upcomingCount}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Future appointments</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">ATTENDEES</span>
          <div className="text-3xl font-black text-emerald-500 font-mono">{members.length}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Family participants</span>
        </div>
      </div>

      {/* Edit Event Dialog */}
      <Dialog open={isEditOpen} onOpenChange={(open) => { setIsEditOpen(open); if (!open) resetForm() }}>
        <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
                <Edit2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">Edit Event</DialogTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Update title, time, location, or notes</p>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleUpdateEvent} className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Event Title</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Start Date & Time</Label>
                <Input
                  required
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">End Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Location</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Description / Notes</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl font-medium text-xs sm:text-sm min-h-[80px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Color Category</Label>
              <div className="flex items-center gap-2">
                {COLOR_OPTIONS.map((c) => (
                  <div
                    key={c.value}
                    onClick={() => setColor(c.value)}
                    className={`h-7 w-7 rounded-full cursor-pointer transition-transform border-2 ${
                      color === c.value ? 'scale-110 border-slate-900 dark:border-white shadow-md' : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.name}
                  />
                ))}
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-lg mt-2"
            >
              {submitting ? 'Updating Event...' : 'Save Event Changes'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail View Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-md rounded-3xl p-6 shadow-2xl">
          {selectedEvent && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-4 w-4 rounded-full" style={{ backgroundColor: selectedEvent.color || '#0d9488' }} />
                  <Badge className="teal-badge text-[10px] uppercase font-black">Event Details</Badge>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { setIsDetailOpen(false); handleOpenEdit(selectedEvent); }}
                    className="h-8 w-8 text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 rounded-lg"
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteEvent(selectedEvent.id)}
                    className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white leading-snug">{selectedEvent.title}</h2>

              {selectedEvent.description && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 font-medium">
                  {selectedEvent.description}
                </p>
              )}

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-indigo-500 shrink-0" />
                  <span>
                    {new Date(selectedEvent.start_time).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}
                  </span>
                </div>

                {selectedEvent.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-indigo-500 shrink-0" />
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(selectedEvent.location)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-500 dark:text-indigo-400 font-bold hover:underline flex items-center gap-1"
                    >
                      {selectedEvent.location} <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Filter and Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl focus:border-indigo-500 text-xs sm:text-sm font-medium shadow-sm"
          />
        </div>

        <Tabs value={filterPeriod} onValueChange={setFilterPeriod} className="w-full sm:w-auto">
          <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl flex items-center gap-1.5 w-full sm:w-auto text-xs font-bold h-auto shadow-sm">
            <TabsTrigger value="all" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">All Events</TabsTrigger>
            <TabsTrigger value="upcoming" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">Upcoming</TabsTrigger>
            <TabsTrigger value="today" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">Today</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Events Grid (Max 4 Shown Default) */}
      {loading ? (
        <div className="text-center py-16 text-slate-500 font-medium">Loading events...</div>
      ) : filteredEvents.length === 0 ? (
        <div className="studio-panel p-12 text-center text-slate-500 space-y-3">
          <CalendarIcon className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">No events scheduled</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto font-medium">
            There are no calendar events matching your search or filters. Click &quot;Add Event&quot; above to create one.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {displayedEvents.map((evt) => (
              <Card key={evt.id} className="studio-panel studio-panel-hover p-6 border-slate-200/80 dark:border-slate-800/80 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-4 w-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: evt.color || '#0d9488' }} />
                    <h3 className="font-extrabold text-xl text-slate-900 dark:text-white leading-snug">{evt.title}</h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenDetail(evt)}
                      className="h-8 w-8 text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                      title="View Details"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenEdit(evt)}
                      className="h-8 w-8 text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                      title="Edit Event"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteEvent(evt.id)}
                      className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                      title="Delete Event"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {evt.description && <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-7 font-normal">{evt.description}</p>}

                <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium pl-7">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                    {new Date(evt.start_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>

                  {evt.location && (
                    <span className="flex items-center gap-1.5 text-indigo-500 dark:text-indigo-400 font-semibold truncate max-w-[200px]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{evt.location}</span>
                    </span>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* View All Toggle Button */}
          {filteredEvents.length > 4 && (
            <div className="text-center pt-2">
              <Button
                onClick={() => setShowAll((prev) => !prev)}
                variant="outline"
                className="border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 hover:text-slate-900 font-bold rounded-2xl px-6 py-2 text-xs"
              >
                {showAll ? 'Show Less (Max 4)' : `View All Events (${filteredEvents.length})`}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
