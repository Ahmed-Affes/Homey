'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Calendar as CalendarIcon, Plus } from 'lucide-react'
import { Event } from '@/types/database'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { WeekCalendarView } from '@/components/calendar/WeekCalendarView'
import { CalendarEventSearch } from '@/components/calendar/CalendarEventSearch'
import { EventDetailDialog } from '@/components/calendar/EventDetailDialog'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EventFormFields } from '@/components/calendar/EventFormFields'
import { EmptyState } from '@/components/design/EmptyState'
import { emitNotification } from '@/lib/notifications/client'
import { useTranslation } from '@/components/providers/I18nProvider'
import { canEditContent, canDeleteContent } from '@/lib/contentPermissions'
import {
  filterEventsForUser,
  eventFilterCounts,
  resolveEndTimeIso,
  buildParticipantRows,
  getEventEndTime,
  weekOffsetForDate,
  type EventFilter,
} from '@/lib/calendar/calendarHelpers'
import { cn } from '@/lib/utils'

function toLocalDatetimeString(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default function CalendarPage() {
  const supabase = createClient()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t } = useTranslation()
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
  const [isImportant, setIsImportant] = useState(false)
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([])
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [eventFilter, setEventFilter] = useState<EventFilter>('upcoming')
  const [rsvpLoading, setRsvpLoading] = useState(false)

  const fetchEvents = useCallback(async () => {
    if (!currentHousehold?.id) {
      setLoading(false)
      return
    }
    try {
      const { data } = await supabase
        .from('events')
        .select('*, participants:event_participants(*)')
        .eq('household_id', currentHousehold.id)
        .order('start_time', { ascending: true })
      if (data) {
        setEvents(data as Event[])
        setSelectedEvent((prev) => (prev ? (data as Event[]).find((e) => e.id === prev.id) ?? prev : null))
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [currentHousehold?.id, supabase])

  const eventIdParam = searchParams.get('event')

  useEffect(() => {
    if (!eventIdParam || loading) return
    const found = events.find((evt) => evt.id === eventIdParam)
    if (found) {
      setSelectedEvent(found)
      setIsDetailOpen(true)
      router.replace('/calendar', { scroll: false })
    }
  }, [eventIdParam, loading, events, router])

  useEffect(() => {
    if (!currentHousehold) { setLoading(false); return }
    void fetchEvents()
  }, [currentHousehold, fetchEvents])

  useEffect(() => {
    if (!currentHousehold?.id) return
    const channel = supabase
      .channel(`events_${currentHousehold.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events', filter: `household_id=eq.${currentHousehold.id}` }, () => {
        void fetchEvents()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_participants' }, () => {
        void fetchEvents()
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [currentHousehold?.id, supabase, fetchEvents])

  const filteredEvents = useMemo(
    () => filterEventsForUser(events, userProfile?.user_id, eventFilter),
    [events, userProfile?.user_id, eventFilter]
  )

  const eventCounts = useMemo(
    () => eventFilterCounts(events, userProfile?.user_id),
    [events, userProfile?.user_id]
  )

  const handleRsvp = useCallback(async (eventId: string, status: 'accepted' | 'declined') => {
    if (!userProfile) return
    setRsvpLoading(true)
    try {
      const { error } = await supabase
        .from('event_participants')
        .upsert({ event_id: eventId, user_id: userProfile.user_id, status })
      if (error) throw error
      toast.success(status === 'accepted' ? t('calendar.rsvpAcceptedToast') : t('calendar.rsvpDeclinedToast'))
      await fetchEvents()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('calendar.failedUpdate'))
    } finally {
      setRsvpLoading(false)
    }
  }, [supabase, userProfile, t, fetchEvents])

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
    setIsImportant(false)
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
    const endIso = resolveEndTimeIso(startTime, endTime)
    if (new Date(endIso) <= new Date(startTime)) {
      toast.error(t('calendar.endBeforeStart'))
      return
    }
    setSubmitting(true)
    try {
      const { data: evt, error: evtErr } = await supabase
        .from('events')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          description: description.trim() || null,
          start_time: new Date(startTime).toISOString(),
          end_time: endIso,
          location: location.trim() || null,
          color,
          created_by: userProfile.user_id,
          is_important: isImportant,
          event_kind: 'general',
        })
        .select()
        .single()
      if (evtErr) throw evtErr
      if (evt) {
        const rows = buildParticipantRows(evt.id, userProfile.user_id, selectedParticipants)
        const { error: partErr } = await supabase.from('event_participants').insert(rows)
        if (partErr) throw partErr
      }
      toast.success(t('calendar.added'))
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'event.created',
        metadata: { title: evt.title, eventId: evt.id },
        targetUserIds: selectedParticipants.filter((id) => id !== userProfile.user_id),
      })
      resetForm()
      setIsCreateOpen(false)
      void fetchEvents()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('calendar.failedCreate'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenEdit = (evt: Event) => {
    if (!canEditContent(evt.created_by, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('calendar.cannotEdit'))
      return
    }
    setEditingEvent(evt)
    setTitle(evt.title)
    setDescription(evt.description || '')
    setStartTime(evt.start_time ? toLocalDatetimeString(new Date(evt.start_time)) : '')
    setEndTime(toLocalDatetimeString(getEventEndTime(evt)))
    setLocation(evt.location || '')
    setColor(evt.color || '#6366f1')
    setIsImportant(evt.is_important ?? false)
    setSelectedParticipants(
      (evt.participants ?? [])
        .map((p) => p.user_id)
        .filter((id) => id !== evt.created_by)
    )
    setIsDetailOpen(false)
    setIsEditOpen(true)
  }

  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEvent || !title.trim() || !startTime || !userProfile) return
    const endIso = resolveEndTimeIso(startTime, endTime)
    if (new Date(endIso) <= new Date(startTime)) {
      toast.error(t('calendar.endBeforeStart'))
      return
    }
    setSubmitting(true)
    try {
      const { error } = await supabase
        .from('events')
        .update({
          title: title.trim(),
          description: description.trim() || null,
          start_time: new Date(startTime).toISOString(),
          end_time: endIso,
          location: location.trim() || null,
          color,
          is_important: editingEvent.event_kind === 'birthday' ? true : isImportant,
        })
        .eq('id', editingEvent.id)
      if (error) throw error

      const creatorId = editingEvent.created_by
      const desiredIds = new Set(selectedParticipants.filter((id) => id !== creatorId))
      const existing = (editingEvent.participants ?? []).filter((p) => p.user_id !== creatorId)
      const toRemove = existing.filter((p) => !desiredIds.has(p.user_id)).map((p) => p.user_id)
      const existingIds = new Set(existing.map((p) => p.user_id))
      const toAdd = [...desiredIds].filter((id) => !existingIds.has(id))

      if (toRemove.length > 0) {
        const { error: delErr } = await supabase
          .from('event_participants')
          .delete()
          .eq('event_id', editingEvent.id)
          .in('user_id', toRemove)
        if (delErr) throw delErr
      }
      if (toAdd.length > 0) {
        const { error: addErr } = await supabase.from('event_participants').insert(
          toAdd.map((user_id) => ({ event_id: editingEvent.id, user_id, status: 'invited' }))
        )
        if (addErr) throw addErr
      }
      const { error: creatorErr } = await supabase
        .from('event_participants')
        .upsert({ event_id: editingEvent.id, user_id: creatorId, status: 'accepted' })
      if (creatorErr) throw creatorErr

      toast.success(t('calendar.updated'))
      if (currentHousehold) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'event.updated',
          metadata: { title: title.trim(), eventId: editingEvent.id },
          targetUserIds: toAdd.length > 0 ? toAdd : undefined,
        })
      }
      resetForm()
      setIsEditOpen(false)
      void fetchEvents()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('calendar.failedUpdate'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteEvent = (eventId: string) => {
    const evt = events.find((e) => e.id === eventId)
    if (!evt || !canDeleteContent(evt.created_by, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('calendar.cannotDelete'))
      return
    }
    setDeleteTarget(evt)
    setIsDetailOpen(false)
  }

  const confirmDeleteEvent = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error } = await supabase.from('events').delete().eq('id', deleteTarget.id)
      if (error) throw error
      if (currentHousehold) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'event.deleted',
          metadata: { title: deleteTarget.title, eventId: deleteTarget.id },
        })
      }
      setEvents((prev) => prev.filter((e) => e.id !== deleteTarget.id))
      if (selectedEvent?.id === deleteTarget.id) setIsDetailOpen(false)
      toast.success(t('calendar.deleted'))
      setDeleteTarget(null)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('calendar.failedDelete'))
    } finally {
      setDeleting(false)
    }
  }

  const formProps = {
    title,
    onTitleChange: setTitle,
    description,
    onDescriptionChange: setDescription,
    startTime,
    onStartTimeChange: setStartTime,
    endTime,
    onEndTimeChange: setEndTime,
    location,
    onLocationChange: setLocation,
    color,
    onColorChange: setColor,
    isImportant,
    onIsImportantChange: setIsImportant,
    lockImportant: editingEvent?.event_kind === 'birthday',
    selectedParticipants,
    onToggleParticipant: toggleParticipant,
    members,
    submitting,
  }

  if (!currentHousehold && !loading) {
    return (
      <PageTransition>
        <EmptyState
          icon={CalendarIcon}
          title={t('common.noHousehold')}
          description={t('empty.noHouseholdCalendar')}
          actionLabel={t('common.goToDashboard')}
          actionHref="/dashboard"
        />
      </PageTransition>
    )
  }

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        badge={t('calendar.badge')}
        title={t('calendar.title')}
        description={t('calendar.description')}
        actions={
          <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) resetForm() }}>
            <DialogTrigger className="teal-btn-primary h-9 px-4 text-sm rounded-lg gap-2 inline-flex items-center">
              <Plus className="h-4 w-4" /> {t('calendar.addEvent')}
            </DialogTrigger>
            <DialogContent className="rounded-xl max-w-lg sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>{t('calendar.addCalendarEvent')}</DialogTitle>
              </DialogHeader>
              <EventFormFields {...formProps} onSubmit={handleCreateEvent} submitLabel={t('calendar.saveEvent')} />
            </DialogContent>
          </Dialog>
        }
      />

      {loading ? (
        <div className="studio-panel p-16 text-center text-muted-foreground text-sm animate-pulse">{t('calendar.loading')}</div>
      ) : (
        <>
          <CalendarEventSearch
            events={events}
            members={members}
            onSelectEvent={(evt) => {
              setWeekOffset(weekOffsetForDate(new Date(evt.start_time)))
              setSelectedEvent(evt)
              setIsDetailOpen(true)
            }}
            onJumpToDate={(date) => setWeekOffset(weekOffsetForDate(date))}
          />
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {([
              ['upcoming', t('calendar.filterUpcoming'), eventCounts.upcoming],
              ['mine', t('calendar.filterMine'), eventCounts.mine],
              ['all', t('calendar.filterAll'), eventCounts.all],
            ] as const).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setEventFilter(id)
                  const targetList = filterEventsForUser(events, userProfile?.user_id, id)
                  if (targetList.length > 0) {
                    setWeekOffset(weekOffsetForDate(new Date(targetList[0].start_time)))
                  }
                }}
                className={cn(
                  'flex items-center gap-2 shrink-0 px-4 py-2.5 rounded-full border text-sm font-semibold transition-all min-h-[44px]',
                  eventFilter === id
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-500/20'
                    : 'bg-card text-foreground border-border/70'
                )}
              >
                {label}
                <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full', eventFilter === id ? 'bg-white/20' : 'bg-secondary')}>{count}</span>
              </button>
            ))}
          </div>
          <WeekCalendarView
            events={filteredEvents}
            members={members}
            weekOffset={weekOffset}
            onWeekChange={setWeekOffset}
            dayCount={dayCount}
            onDayCountChange={setDayCount}
            onEventClick={(evt) => { setSelectedEvent(evt); setIsDetailOpen(true) }}
            onSlotClick={openCreateAtSlot}
            onAddEvent={() => setIsCreateOpen(true)}
          />
        </>
      )}

      <Dialog open={isEditOpen} onOpenChange={(open) => { setIsEditOpen(open); if (!open) resetForm() }}>
        <DialogContent className="rounded-xl max-w-lg sm:max-w-2xl">
          <DialogHeader><DialogTitle>{t('calendar.editEvent')}</DialogTitle></DialogHeader>
          <EventFormFields {...formProps} onSubmit={handleUpdateEvent} submitLabel={t('calendar.saveChanges')} />
        </DialogContent>
      </Dialog>

      <EventDetailDialog
        event={selectedEvent}
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        members={members}
        currentUserId={userProfile?.user_id}
        canEdit={selectedEvent ? canEditContent(selectedEvent.created_by, userProfile?.user_id, userProfile?.role) : false}
        canDelete={selectedEvent ? canDeleteContent(selectedEvent.created_by, userProfile?.user_id, userProfile?.role) : false}
        onEdit={handleOpenEdit}
        onDelete={handleDeleteEvent}
        onRsvp={handleRsvp}
        rsvpLoading={rsvpLoading}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t('calendar.deleteTitle')}
        description={deleteTarget ? t('calendar.deleteConfirm', { title: deleteTarget.title }) : ''}
        confirmLabel={t('calendar.deleteAction')}
        onConfirm={confirmDeleteEvent}
        loading={deleting}
      />
    </PageTransition>
  )
}
