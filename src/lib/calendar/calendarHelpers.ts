import type { Event, EventParticipant, Profile } from '@/types/database'

export type EventFilter = 'all' | 'mine' | 'upcoming'

export const GRID_START_HOUR = 0
export const GRID_END_HOUR = 24
export const HOUR_HEIGHT_PX = 48

export function getEventEndTime(evt: Event): Date {
  if (evt.end_time) return new Date(evt.end_time)
  return new Date(new Date(evt.start_time).getTime() + 3600000)
}

export function defaultEventEndIso(startIso: string): string {
  const start = new Date(startIso)
  return new Date(start.getTime() + 3600000).toISOString()
}

export function resolveEndTimeIso(startLocal: string, endLocal: string): string {
  const start = new Date(startLocal)
  if (!endLocal) return defaultEventEndIso(start.toISOString())
  const end = new Date(endLocal)
  if (end <= start) return defaultEventEndIso(start.toISOString())
  return end.toISOString()
}

export function isSameCalendarDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

/** True if any part of the event falls on this calendar day. */
export function eventOccursOnDay(evt: Event, day: Date): boolean {
  const start = new Date(evt.start_time)
  const end = getEventEndTime(evt)
  const dayStart = new Date(day)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)
  return start < dayEnd && end > dayStart
}

export function getDaySegment(
  evt: Event,
  day: Date,
  gridStartHour = GRID_START_HOUR,
  gridEndHour = GRID_END_HOUR
) {
  const start = new Date(evt.start_time)
  const end = getEventEndTime(evt)
  const dayStart = new Date(day)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)

  const segStart = start < dayStart ? dayStart : start
  const segEnd = end > dayEnd ? dayEnd : end

  const startMin = segStart.getHours() * 60 + segStart.getMinutes()
  const endMin = segEnd.getHours() * 60 + segEnd.getMinutes() || 24 * 60
  const gridStartMin = gridStartHour * 60
  const gridEndMin = gridEndHour * 60

  const clampedStart = Math.max(startMin, gridStartMin)
  const clampedEnd = Math.min(endMin, gridEndMin)
  const top = ((clampedStart - gridStartMin) / 60) * HOUR_HEIGHT_PX
  const height = Math.max(((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT_PX, 28)

  return {
    top,
    height,
    visible: clampedEnd > clampedStart,
    segStartMs: segStart.getTime(),
    segEndMs: segEnd.getTime(),
  }
}

export type LayoutedEvent = {
  event: Event
  column: number
  totalColumns: number
  top: number
  height: number
  continuesFromPreviousDay: boolean
  continuesToNextDay: boolean
}

export function layoutDayEvents(
  events: Event[],
  day: Date,
  gridStartHour = GRID_START_HOUR,
  gridEndHour = GRID_END_HOUR
): LayoutedEvent[] {
  const dayEvents = events.filter((e) => eventOccursOnDay(e, day))
  const sorted = [...dayEvents].sort((a, b) => {
    const sa = new Date(a.start_time).getTime()
    const sb = new Date(b.start_time).getTime()
    if (sa !== sb) return sa - sb
    return getEventEndTime(b).getTime() - getEventEndTime(a).getTime()
  })

  const placed: LayoutedEvent[] = []
  const columnEnds: number[] = []

  for (const event of sorted) {
    const seg = getDaySegment(event, day, gridStartHour, gridEndHour)
    if (!seg.visible) continue

    let column = 0
    while (columnEnds[column] !== undefined && columnEnds[column] > seg.segStartMs) {
      column++
    }
    columnEnds[column] = seg.segEndMs

    const dayStart = new Date(day)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(dayStart)
    dayEnd.setDate(dayEnd.getDate() + 1)

    placed.push({
      event,
      column,
      totalColumns: 1,
      top: seg.top,
      height: seg.height,
      continuesFromPreviousDay: new Date(event.start_time) < dayStart,
      continuesToNextDay: getEventEndTime(event) > dayEnd,
    })
  }

  // Expand totalColumns within each overlap cluster
  for (let i = 0; i < placed.length; i++) {
    let maxCol = placed[i].column
    const { segStartMs: a0, segEndMs: a1 } = getDaySegment(placed[i].event, day, gridStartHour, gridEndHour)
    for (let j = 0; j < placed.length; j++) {
      if (i === j) continue
      const { segStartMs: b0, segEndMs: b1 } = getDaySegment(placed[j].event, day, gridStartHour, gridEndHour)
      if (a0 < b1 && a1 > b0) {
        maxCol = Math.max(maxCol, placed[j].column)
      }
    }
    const clusterCols = maxCol + 1
    for (let j = 0; j < placed.length; j++) {
      const { segStartMs: b0, segEndMs: b1 } = getDaySegment(placed[j].event, day, gridStartHour, gridEndHour)
      if (a0 < b1 && a1 > b0) {
        placed[j].totalColumns = Math.max(placed[j].totalColumns, clusterCols)
      }
    }
  }

  return placed
}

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

export function isEventUpcoming(evt: Event, now = new Date()) {
  const end = getEventEndTime(evt)
  return end >= now
}

export function isEventMine(evt: Event, userId: string | undefined) {
  if (!userId) return false
  return evt.created_by === userId || evt.participants?.some((p) => p.user_id === userId)
}

export function filterEventsForUser(
  events: Event[],
  userId: string | undefined,
  filter: EventFilter
) {
  return events.filter((evt) => {
    if (filter === 'mine' && !isEventMine(evt, userId)) return false
    if (filter === 'upcoming' && !isEventUpcoming(evt)) return false
    if (filter === 'all') return true
    return true
  })
}

export function eventFilterCounts(events: Event[], userId: string | undefined) {
  const upcoming = events.filter((e) => isEventUpcoming(e))
  const mine = userId ? events.filter((e) => isEventMine(e, userId)) : []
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

export function formatHourLabel(hour: number, locale: string): string {
  if (hour >= 24) return ''
  if (locale === 'fr') return `${String(hour).padStart(2, '0')}h`
  if (locale === 'ar') {
    const d = new Date()
    d.setHours(hour, 0, 0, 0)
    return d.toLocaleTimeString('ar', { hour: 'numeric', hour12: true }).replace(/\s+/g, '\u202f')
  }
  const period = hour < 12 ? 'AM' : 'PM'
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12} ${period}`
}

export function searchEvents(events: Event[], query: string, members: Profile[] = []): Event[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return events.filter((evt) => {
    const haystack = [
      evt.title,
      evt.description,
      evt.location,
      ...(evt.participants ?? []).map((p) => members.find((m) => m.user_id === p.user_id)?.full_name),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })
}

export function weekOffsetForDate(target: Date, from = new Date()): number {
  const getMon = (d: Date) => {
    const date = new Date(d)
    const day = date.getDay()
    const diff = day === 0 ? -6 : 1 - day
    date.setDate(date.getDate() + diff)
    date.setHours(0, 0, 0, 0)
    return date
  }
  const monTarget = getMon(target).getTime()
  const monFrom = getMon(from).getTime()
  return Math.round((monTarget - monFrom) / (7 * 86400000))
}

/** Participant ids excluding creator duplicates; creator should be accepted. */
export function buildParticipantRows(
  eventId: string,
  creatorId: string,
  invitedIds: string[]
) {
  const unique = [...new Set(invitedIds.filter((id) => id !== creatorId))]
  const rows: { event_id: string; user_id: string; status: 'invited' | 'accepted' }[] = unique.map((user_id) => ({
    event_id: eventId,
    user_id,
    status: 'invited',
  }))
  rows.unshift({ event_id: eventId, user_id: creatorId, status: 'accepted' })
  return rows
}
