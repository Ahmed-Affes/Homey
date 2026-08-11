'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  Check,
  Trash2,
  Edit2,
  ExternalLink,
} from 'lucide-react'
import { Event } from '@/types/database'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { WeekCalendarView } from '@/components/calendar/WeekCalendarView'
import { EmptyState } from '@/components/design/EmptyState'

const COLOR_OPTIONS = [
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Violet', value: '#8b5cf6' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Rose', value: '#f43f5e' },
]

function toLocalDatetimeString(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default function CalendarPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)
  const [dayCount, setDayCount] = useState<5 | 7>(7)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [color, setColor] = useState('#6366f1')
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([])

  useEffect(() => {
    if (!currentHousehold) { setLoading(false); return }
    fetchEvents()
  }, [currentHousehold])

  async function fetchEvents() {
    try {
      const { data } = await supabase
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

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setStartTime('')
    setEndTime('')
    setLocation('')
    setColor('#6366f1')
    setSelectedParticipants([])
    setEditingEvent(null)
  }

  const openCreateAtSlot = (date: Date, hour: number) => {
    const start = new Date(date)
    start.setHours(hour, 0, 0, 0)
    const end = new Date(start)
    end.setHours(hour + 1, 0, 0, 0)
    setStartTime(toLocalDatetimeString(start))
    setEndTime(toLocalDatetimeString(end))
    setIsCreateOpen(true)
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
        await supabase.from('event_participants').insert(
          selectedParticipants.map((uId) => ({ event_id: evt.id, user_id: uId, status: 'accepted' }))
        )
      }
      toast.success('Event added to calendar!')
      resetForm()
      setIsCreateOpen(false)
      fetchEvents()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create event')
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenEdit = (evt: Event) => {
    setEditingEvent(evt)
    setTitle(evt.title)
    setDescription(evt.description || '')
    setStartTime(evt.start_time ? toLocalDatetimeString(new Date(evt.start_time)) : '')
    setEndTime(evt.end_time ? toLocalDatetimeString(new Date(evt.end_time)) : '')
    setLocation(evt.location || '')
    setColor(evt.color || '#6366f1')
    setIsDetailOpen(false)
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
      toast.success('Event updated!')
      resetForm()
      setIsEditOpen(false)
      fetchEvents()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update event')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteEvent = async (eventId: string) => {
    try {
      const { error } = await supabase.from('events').delete().eq('id', eventId)
      if (error) throw error
      setEvents((prev) => prev.filter((e) => e.id !== eventId))
      if (selectedEvent?.id === eventId) setIsDetailOpen(false)
      toast.success('Event deleted')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete event')
    }
  }

  const EventFormFields = ({ onSubmit, submitLabel }: { onSubmit: (e: React.FormEvent) => void; submitLabel: string }) => (
    <form onSubmit={onSubmit} className="space-y-4 pt-2">
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Event title</Label>
        <Input required placeholder="e.g. Dentist / Family picnic" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Start</Label>
          <Input required type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">End</Label>
          <Input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Location</Label>
        <Input placeholder="Optional" value={location} onChange={(e) => setLocation(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Notes</Label>
        <Textarea placeholder="Optional details..." value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[72px]" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Color</Label>
        <div className="flex items-center gap-2">
          {COLOR_OPTIONS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColor(c.value)}
              className={`h-7 w-7 rounded-full border-2 transition-transform ${color === c.value ? 'scale-110 border-foreground shadow-md' : 'border-transparent hover:scale-105'}`}
              style={{ backgroundColor: c.value }}
              title={c.name}
            />
          ))}
        </div>
      </div>
      {members.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Participants</Label>
          <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto p-1.5 rounded-lg bg-secondary/40 border border-border">
            {members.map((m) => {
              const selected = selectedParticipants.includes(m.user_id)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleParticipant(m.user_id)}
                  className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs transition-all border ${selected ? 'bg-indigo-500/10 border-indigo-500/40 font-medium' : 'border-transparent hover:bg-secondary'}`}
                >
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={m.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white text-[9px]">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="truncate">{m.full_name}</span>
                  {selected && <Check className="h-3 w-3 text-indigo-500 ml-auto shrink-0" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <Button type="submit" disabled={submitting} className="w-full teal-btn-primary h-10 rounded-lg">
        {submitting ? 'Saving...' : submitLabel}
      </Button>
    </form>
  )

  if (!currentHousehold && !loading) {
    return (
      <PageTransition>
        <EmptyState icon={CalendarIcon} title="No household" description="Join or create a household to use the shared calendar." actionLabel="Go to dashboard" actionHref="/dashboard" />
      </PageTransition>
    )
  }

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        badge="Live schedule"
        title="Shared Calendar"
        description="Week view — click any time slot to schedule, or click an event to view details."
        actions={
          <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) resetForm() }}>
            <DialogTrigger>
              <Button className="teal-btn-primary h-9 px-4 text-sm rounded-lg gap-2">
                <Plus className="h-4 w-4" /> Add event
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-xl max-w-md">
              <DialogHeader>
                <DialogTitle>Add calendar event</DialogTitle>
              </DialogHeader>
              <EventFormFields onSubmit={handleCreateEvent} submitLabel="Save event" />
            </DialogContent>
          </Dialog>
        }
      />

      {loading ? (
        <div className="studio-panel p-16 text-center text-muted-foreground text-sm animate-pulse">Loading calendar...</div>
      ) : (
        <WeekCalendarView
          events={events}
          members={members}
          weekOffset={weekOffset}
          onWeekChange={setWeekOffset}
          dayCount={dayCount}
          onDayCountChange={setDayCount}
          onEventClick={(evt) => { setSelectedEvent(evt); setIsDetailOpen(true) }}
          onSlotClick={openCreateAtSlot}
          onAddEvent={() => setIsCreateOpen(true)}
        />
      )}

      {/* Edit dialog */}
      <Dialog open={isEditOpen} onOpenChange={(open) => { setIsEditOpen(open); if (!open) resetForm() }}>
        <DialogContent className="rounded-xl max-w-md">
          <DialogHeader><DialogTitle>Edit event</DialogTitle></DialogHeader>
          <EventFormFields onSubmit={handleUpdateEvent} submitLabel="Save changes" />
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="rounded-xl max-w-md">
          {selectedEvent && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className="teal-badge text-[10px]">Event</Badge>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenEdit(selectedEvent)}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeleteEvent(selectedEvent.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full" style={{ backgroundColor: selectedEvent.color || '#6366f1' }} />
                <h2 className="text-xl font-semibold">{selectedEvent.title}</h2>
              </div>
              {selectedEvent.description && (
                <p className="text-sm text-muted-foreground bg-secondary/50 p-3 rounded-lg">{selectedEvent.description}</p>
              )}
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="h-4 w-4 text-indigo-500" />
                  {new Date(selectedEvent.start_time).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}
                  {selectedEvent.end_time && ` – ${new Date(selectedEvent.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                </div>
                {selectedEvent.location && (
                  <a
                    href={`https://maps.google.com/?q=${encodeURIComponent(selectedEvent.location)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-indigo-500 hover:underline"
                  >
                    <MapPin className="h-4 w-4" /> {selectedEvent.location} <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageTransition>
  )
}
