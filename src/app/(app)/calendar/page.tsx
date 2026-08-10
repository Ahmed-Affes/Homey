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
  { name: 'Teal', value: '#0d9488' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Amber', value: '#f59e0b' },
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
      setTitle('')
      setDescription('')
      setStartTime('')
      setEndTime('')
      setLocation('')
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
      const { error } = await supabase.from('events').delete().eq('id', eventId)
      if (error) throw error
      setEvents((prev) => prev.filter((e) => e.id !== eventId))
      toast.success('Event deleted')
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete event')
    }
  }

  const filteredEvents = events.filter((evt) => {
    const matchesSearch = evt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (evt.description && evt.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (evt.location && evt.location.toLowerCase().includes(searchQuery.toLowerCase()))

    if (!matchesSearch) return false

    const now = new Date()
    const evtDate = new Date(evt.start_time)

    if (filterPeriod === 'upcoming') return evtDate >= now
    if (filterPeriod === 'today') return evtDate.toDateString() === now.toDateString()
    return true
  })

  return (
    <div className="space-y-6">
      {/* Top Banner Linear Card */}
      <div className="linear-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className="teal-badge text-[10px] uppercase font-bold">
                Family Schedule
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Shared Calendar</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Keep everyone aligned on appointments, trips, and events</p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger>
              <div className="teal-btn-primary px-5 py-3 text-white font-extrabold rounded-xl flex items-center gap-2 text-sm cursor-pointer">
                <Plus className="h-5 w-5" /> Add Event
              </div>
            </DialogTrigger>
            <DialogContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-2xl p-6 shadow-2xl">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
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
                              ? 'bg-teal-100 dark:bg-teal-950 border-teal-500 text-teal-900 dark:text-white font-bold'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={m.avatar_url || ''} />
                            <AvatarFallback className="bg-teal-600 text-white text-[10px] font-bold">
                              {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs truncate">{m.full_name}</span>
                          {selected && <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 ml-auto shrink-0" />}
                        </div>
                      )
                    })}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 teal-btn-primary text-white font-bold rounded-xl shadow-lg mt-2"
                >
                  {submitting ? 'Saving Event...' : 'Save Calendar Event'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search calendar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl focus:border-teal-500 text-xs sm:text-sm font-medium"
          />
        </div>

        <Tabs value={filterPeriod} onValueChange={setFilterPeriod} className="w-full sm:w-auto">
          <TabsList className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 rounded-xl flex items-center gap-2 w-full sm:w-auto text-xs font-bold h-auto">
            <TabsTrigger value="all" className="rounded-lg px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">All Events</TabsTrigger>
            <TabsTrigger value="upcoming" className="rounded-lg px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">Upcoming</TabsTrigger>
            <TabsTrigger value="today" className="rounded-lg px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">Today</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Events Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-500 font-medium">Loading events...</div>
      ) : filteredEvents.length === 0 ? (
        <div className="linear-card p-12 text-center text-slate-500 space-y-3">
          <CalendarIcon className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">No events scheduled</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto font-medium">
            There are no calendar events matching your search or filters. Click &quot;Add Event&quot; above to create one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEvents.map((evt) => (
            <Card key={evt.id} className="linear-card linear-card-hover p-5 border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-4 w-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: evt.color || '#0d9488' }} />
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{evt.title}</h3>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteEvent(evt.id)}
                  className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {evt.description && <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-7">{evt.description}</p>}

              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-medium pl-7">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                  {new Date(evt.start_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                </span>

                {evt.location && (
                  <span className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400 font-semibold">
                    <MapPin className="h-3.5 w-3.5" />
                    {evt.location}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
