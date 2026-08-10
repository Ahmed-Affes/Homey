'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Calendar as CalendarIcon, Plus, Clock, MapPin, Trash2 } from 'lucide-react'
import { Event } from '@/types/database'

export default function CalendarPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile } = useHouseholdStore()

  const [events, setEvents] = useState<Event[]>([])
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  // Event form
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [color, setColor] = useState('#6366f1')

  useEffect(() => {
    if (!currentHousehold) return

    async function loadEvents() {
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

    loadEvents()
  }, [currentHousehold])

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !startTime || !endTime || !currentHousehold || !userProfile) return

    try {
      const { data, error } = await supabase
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

      toast.success('Event added to calendar!')
      setIsCreateOpen(false)
      setTitle('')
      setDescription('')
      setLocation('')

      setEvents((prev) => [...prev, data].sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()))
    } catch (err: any) {
      toast.error(err.message || 'Failed to create event')
    }
  }

  const handleDeleteEvent = async (id: string) => {
    try {
      await supabase.from('events').delete().eq('id', id)
      toast.success('Event deleted')
      setEvents((prev) => prev.filter((e) => e.id !== id))
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete event')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <CalendarIcon className="h-6 w-6 text-purple-400" /> Family Calendar
          </h1>
          <p className="text-xs text-slate-400">Coordinate events, appointments, and family gatherings</p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger>
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl gap-2 shadow-lg shadow-purple-600/30 px-4 py-2 flex items-center cursor-pointer text-sm">
              <Plus className="h-4 w-4" /> Add Event
            </div>
          </DialogTrigger>
          <DialogContent className="bg-slate-900 border-slate-800 text-white max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Add Family Event</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateEvent} className="space-y-4 py-2">
              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Event Title</Label>
                <Input
                  required
                  placeholder="Dentist Appointment / Sunday Lunch"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Start Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-white rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">End Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Location (Optional)</Label>
                <Input
                  placeholder="Central Park / Home"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Color Badge</Label>
                <div className="flex items-center gap-3">
                  {['#6366f1', '#a855f7', '#ec4899', '#10b981', '#f59e0b'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`h-8 w-8 rounded-full border-2 transition-all ${
                        color === c ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-70'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Description</Label>
                <Textarea
                  placeholder="Details about the event..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl">
                Save Event
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Events List */}
      <div className="space-y-4">
        {events.length === 0 ? (
          <Card className="p-12 text-center bg-slate-900/60 border-slate-800 text-slate-400 rounded-2xl">
            <CalendarIcon className="h-10 w-10 mx-auto mb-2 text-slate-600" />
            <p className="text-sm font-medium">No upcoming events scheduled.</p>
          </Card>
        ) : (
          events.map((evt) => (
            <Card
              key={evt.id}
              className="p-5 bg-slate-900/90 border-slate-800 hover:border-slate-700 transition-all rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="h-12 w-2 rounded-full" style={{ backgroundColor: evt.color || '#6366f1' }} />
                <div className="space-y-1">
                  <h3 className="font-bold text-lg text-white">{evt.title}</h3>
                  {evt.description && <p className="text-xs text-slate-400">{evt.description}</p>}
                  <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-purple-400" />
                      {new Date(evt.start_time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                    {evt.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-pink-400" /> {evt.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDeleteEvent(evt.id)}
                className="text-slate-500 hover:text-rose-400 hover:bg-slate-800 self-end md:self-center"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
