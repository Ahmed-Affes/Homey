'use client'

import { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  CalendarDays,
  Target,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Event } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import type { Profile } from '@/types/database'

const START_HOUR = 7
const END_HOUR = 21
const HOUR_HEIGHT = 52
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)

function getMonday(d: Date): Date {
  const date = new Date(d)
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  date.setHours(0, 0, 0, 0)
  return date
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function isSameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

function formatHour(h: number) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:00 ${ampm}`
}

function formatDuration(ms: number) {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

function getEventPosition(evt: Event) {
  const start = new Date(evt.start_time)
  const end = evt.end_time ? new Date(evt.end_time) : new Date(start.getTime() + 3600000)
  const startMin = start.getHours() * 60 + start.getMinutes()
  const endMin = end.getHours() * 60 + end.getMinutes()
  const gridStart = START_HOUR * 60
  const gridEnd = END_HOUR * 60
  const clampedStart = Math.max(startMin, gridStart)
  const clampedEnd = Math.min(endMin, gridEnd)
  const top = ((clampedStart - gridStart) / 60) * HOUR_HEIGHT
  const height = Math.max(((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT, 32)
  return { top, height, visible: clampedEnd > gridStart && clampedStart < gridEnd }
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.replace('#', '')
  const r = parseInt(h.substring(0, 2), 16)
  const g = parseInt(h.substring(2, 4), 16)
  const b = parseInt(h.substring(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

interface WeekCalendarViewProps {
  events: Event[]
  members: Profile[]
  weekOffset: number
  onWeekChange: (offset: number) => void
  dayCount: 5 | 7
  onDayCountChange: (count: 5 | 7) => void
  onEventClick: (event: Event) => void
  onSlotClick: (date: Date, hour: number) => void
  onAddEvent: () => void
}

export function WeekCalendarView({
  events,
  members,
  weekOffset,
  onWeekChange,
  dayCount,
  onDayCountChange,
  onEventClick,
  onSlotClick,
}: WeekCalendarViewProps) {
  const today = new Date()
  const weekStart = useMemo(() => addDays(getMonday(today), weekOffset * 7), [weekOffset])
  const weekDays = useMemo(() => Array.from({ length: dayCount }, (_, i) => addDays(weekStart, i)), [weekStart, dayCount])

  const weekLabel = useMemo(() => {
    const end = addDays(weekStart, dayCount - 1)
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
    return `${weekStart.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`
  }, [weekStart, dayCount])

  const weekEvents = useMemo(
    () => events.filter((e) => weekDays.some((d) => isSameDay(new Date(e.start_time), d))),
    [events, weekDays]
  )

  const weekTotalMs = useMemo(
    () =>
      weekEvents.reduce((acc, e) => {
        const s = new Date(e.start_time).getTime()
        const end = e.end_time ? new Date(e.end_time).getTime() : s + 3600000
        return acc + (end - s)
      }, 0),
    [weekEvents]
  )

  const colorBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    weekEvents.forEach((e) => {
      const c = e.color || '#6366f1'
      const s = new Date(e.start_time).getTime()
      const end = e.end_time ? new Date(e.end_time).getTime() : s + 3600000
      map.set(c, (map.get(c) || 0) + (end - s))
    })
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [weekEvents])

  const todayEvents = useMemo(
    () =>
      events
        .filter((e) => isSameDay(new Date(e.start_time), today))
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()),
    [events, today]
  )

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => new Date(e.start_time) >= today)
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
        .slice(0, 5),
    [events, today]
  )

  const dayHours = useMemo(
    () =>
      weekDays.map((day) => {
        const dayEvts = weekEvents.filter((e) => isSameDay(new Date(e.start_time), day))
        const ms = dayEvts.reduce((acc, e) => {
          const s = new Date(e.start_time).getTime()
          const end = e.end_time ? new Date(e.end_time).getTime() : s + 3600000
          return acc + (end - s)
        }, 0)
        return ms
      }),
    [weekDays, weekEvents]
  )

  const gridHeight = HOURS.length * HOUR_HEIGHT

  return (
    <div className="flex flex-col xl:flex-row gap-4">
      {/* Main calendar grid */}
      <div className="flex-1 min-w-0 studio-panel overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-4 border-b border-border/60">
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => onWeekChange(weekOffset - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => onWeekChange(weekOffset + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <div className="ml-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{weekLabel}</p>
              <p className="text-[10px] text-muted-foreground">Week total · {formatDuration(weekTotalMs)}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-border/60 p-0.5 bg-secondary/40">
              <button
                type="button"
                onClick={() => onDayCountChange(5)}
                className={cn(
                  'px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors',
                  dayCount === 5 ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                5 days
              </button>
              <button
                type="button"
                onClick={() => onDayCountChange(7)}
                className={cn(
                  'px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors',
                  dayCount === 7 ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                7 days
              </button>
            </div>
            <Button variant="outline" size="sm" className="h-8 text-xs rounded-lg" onClick={() => onWeekChange(0)}>
              Today
            </Button>
          </div>
        </div>

        {/* Color breakdown bar */}
        {colorBreakdown.length > 0 && (
          <div className="px-4 py-2 border-b border-border/60">
            <div className="flex h-2 rounded-full overflow-hidden gap-px">
              {colorBreakdown.map(([color, ms]) => (
                <motion.div
                  key={color}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full origin-left"
                  style={{ flex: ms, backgroundColor: color }}
                  title={formatDuration(ms)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Scrollable grid — contained horizontal scroll on tablet only */}
        <div className="w-full max-w-full scroll-x-contain lg:overflow-visible">
          <div className="min-w-[560px] lg:min-w-0">
            {/* Day headers */}
            <div className="grid border-b border-border/60" style={{ gridTemplateColumns: `56px repeat(${dayCount}, 1fr)` }}>
              <div className="p-2" />
              {weekDays.map((day, i) => {
                const isToday = isSameDay(day, today)
                return (
                  <div
                    key={day.toISOString()}
                    className={cn(
                      'p-2 text-center border-l border-border/40',
                      isToday && 'bg-indigo-500/5'
                    )}
                  >
                    <p className={cn('text-lg font-semibold font-mono', isToday && 'text-indigo-500')}>
                      {day.getDate()}
                    </p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                      {day.toLocaleDateString(undefined, { weekday: 'short' })}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      {dayHours[i] > 0 ? formatDuration(dayHours[i]) : '—'}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* Time grid */}
            <div className="grid relative" style={{ gridTemplateColumns: `56px repeat(${dayCount}, 1fr)` }}>
              {/* Hour labels */}
              <div className="relative border-r border-border/40" style={{ height: gridHeight }}>
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="absolute left-0 right-0 text-[10px] text-muted-foreground font-mono pr-2 text-right -translate-y-2"
                    style={{ top: (h - START_HOUR) * HOUR_HEIGHT }}
                  >
                    {formatHour(h)}
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {weekDays.map((day) => {
                const isToday = isSameDay(day, today)
                const dayEvents = weekEvents.filter((e) => isSameDay(new Date(e.start_time), day))

                return (
                  <div
                    key={day.toISOString()}
                    className={cn('relative border-l border-border/40', isToday && 'bg-indigo-500/[0.03]')}
                    style={{ height: gridHeight }}
                  >
                    {/* Hour lines + click slots */}
                    {HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => onSlotClick(day, h)}
                        className="absolute left-0 right-0 border-t border-border/30 hover:bg-indigo-500/5 transition-colors cursor-pointer"
                        style={{ top: (h - START_HOUR) * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                        aria-label={`Add event on ${day.toLocaleDateString()} at ${formatHour(h)}`}
                      />
                    ))}

                    {/* Now indicator */}
                    {isToday && (() => {
                      const now = new Date()
                      const nowMin = now.getHours() * 60 + now.getMinutes()
                      if (nowMin < START_HOUR * 60 || nowMin > END_HOUR * 60) return null
                      const top = ((nowMin - START_HOUR * 60) / 60) * HOUR_HEIGHT
                      return (
                        <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top }}>
                          <div className="flex items-center">
                            <div className="h-2 w-2 rounded-full bg-rose-500 -ml-1 shrink-0" />
                            <div className="flex-1 h-px bg-rose-500/70" />
                          </div>
                        </div>
                      )
                    })()}

                    {/* Event blocks */}
                    {dayEvents.map((evt, idx) => {
                      const { top, height, visible } = getEventPosition(evt)
                      if (!visible) return null
                      const color = evt.color || '#6366f1'

                      return (
                        <motion.button
                          key={evt.id}
                          type="button"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: idx * 0.04, duration: 0.3 }}
                          onClick={(e) => { e.stopPropagation(); onEventClick(evt) }}
                          className="absolute left-1 right-1 rounded-md overflow-hidden text-left z-10 group border-l-[3px] shadow-sm hover:shadow-md transition-shadow"
                          style={{
                            top,
                            height,
                            backgroundColor: hexToRgba(color, 0.15),
                            borderLeftColor: color,
                          }}
                        >
                          <div className="p-1.5 h-full flex flex-col">
                            <p className="text-[11px] font-semibold text-foreground leading-tight truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {evt.title}
                            </p>
                            {height >= 48 && (
                              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                                {new Date(evt.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                {evt.end_time && ` – ${new Date(evt.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                              </p>
                            )}
                            {height >= 64 && evt.location && (
                              <p className="text-[9px] text-muted-foreground mt-auto truncate flex items-center gap-0.5">
                                <MapPin className="h-2.5 w-2.5 shrink-0" /> {evt.location}
                              </p>
                            )}
                          </div>
                        </motion.button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right sidebar */}
      <div className="xl:w-72 shrink-0 space-y-4">
        {/* Week goal widget */}
        <div className="studio-panel p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-indigo-500" />
            <p className="text-sm font-semibold">This week</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative h-14 w-14 shrink-0">
              <svg className="h-14 w-14 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="2" className="text-secondary" />
                <circle
                  cx="18" cy="18" r="15.5" fill="none" stroke="#6366f1" strokeWidth="2.5"
                  strokeDasharray={`${Math.min(weekEvents.length / 10, 1) * 97.4} 97.4`}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold font-mono">
                {weekEvents.length}
              </span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Events scheduled</p>
              <p className="text-sm font-medium">{formatDuration(weekTotalMs)} total</p>
            </div>
          </div>
        </div>

        {/* Today */}
        <div className="studio-panel p-4 space-y-3">
          <p className="section-label flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> Today
          </p>
          {todayEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No events today — click the grid to add one.</p>
          ) : (
            <div className="space-y-2">
              {todayEvents.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => onEventClick(evt)}
                  className="w-full text-left p-2.5 rounded-lg interactive-row"
                >
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: evt.color || '#6366f1' }} />
                    <p className="text-xs font-medium truncate">{evt.title}</p>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 pl-4">
                    <Clock className="h-2.5 w-2.5" />
                    {new Date(evt.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming */}
        <div className="studio-panel p-4 space-y-3">
          <p className="section-label">Upcoming</p>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">Nothing scheduled yet.</p>
          ) : (
            <div className="space-y-2">
              {upcomingEvents.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => onEventClick(evt)}
                  className="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-secondary/50 transition-colors"
                >
                  <div
                    className="h-8 w-1 rounded-full shrink-0 mt-0.5"
                    style={{ backgroundColor: evt.color || '#6366f1' }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{evt.title}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(evt.start_time).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Family */}
        {members.length > 0 && (
          <div className="studio-panel p-4 space-y-3">
            <p className="section-label">Family</p>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-secondary/60 text-[10px]">
                  <Avatar className="h-5 w-5">
                    <AvatarImage src={m.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white text-[8px]">
                      {m.full_name?.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium truncate max-w-[80px]">{m.full_name?.split(' ')[0]}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
