import type { Event, EventParticipant, Profile } from '@/types/database'

export type EventFilter = 'all' | 'mine' | 'upcoming'

export function enrichEventParticipants(
  event: Event,
  participants: EventParticipant[],
  members: Profile[]
): Event {
  return {
    ...event,
    participants: participants.map((p) => ({
      ...p,
      profile: members.find((m) => m.user_id === p.user_id),
    })),
  }
}

export function eventParticipantProgress(participants: EventParticipant[] | undefined) {
  const list = participants ?? []
  const status = (p: EventParticipant) => (p as EventParticipant & { status?: string }).status ?? 'invited'
  return {
    total: list.length,
    accepted: list.filter((p) => status(p) === 'accepted').length,
    declined: list.filter((p) => status(p) === 'declined').length,
    invited: list.filter((p) => status(p) === 'invited' || !status(p)).length,
  }
}

export function isEventCreator(event: Event, userId: string | undefined) {
  return !!userId && event.created_by === userId
}

export function isEventParticipant(event: Event, userId: string | undefined) {
  if (!userId) return false
  return (event.participants ?? []).some((p) => p.user_id === userId)
}

export function getEventParticipantRecord(event: Event, userId: string | undefined) {
  if (!userId) return undefined
  return event.participants?.find((p) => p.user_id === userId)
}

export function filterEventsForUser(
  events: Event[],
  userId: string | undefined,
  filter: EventFilter
) {
  const now = new Date()
  return events.filter((evt) => {
    const end = evt.end_time ? new Date(evt.end_time) : new Date(evt.start_time)
    const isUpcoming = end >= now

    if (filter === 'upcoming' && !isUpcoming) return false
    if (filter === 'mine' && userId) {
      const creator = evt.created_by === userId
      const participant = evt.participants?.some((p) => p.user_id === userId)
      return creator || participant
    }
    if (filter === 'upcoming') return isUpcoming
    return true
  })
}

export function eventFilterCounts(events: Event[], userId: string | undefined) {
  const now = new Date()
  const upcoming = events.filter((e) => {
    const end = e.end_time ? new Date(e.end_time) : new Date(e.start_time)
    return end >= now
  })
  const mine = userId
    ? events.filter(
        (e) =>
          e.created_by === userId || e.participants?.some((p) => p.user_id === userId)
      )
    : []
  return { all: events.length, mine: mine.length, upcoming: upcoming.length }
}

export function calendarViewForUser(
  event: Event,
  userId: string | undefined
): 'organizer' | 'participant' | 'household' {
  if (isEventCreator(event, userId)) return 'organizer'
  if (isEventParticipant(event, userId)) return 'participant'
  return 'household'
}
