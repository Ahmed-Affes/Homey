'use client'

import { useMemo, useRef, useEffect } from 'react'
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
import { UserAvatar } from '@/components/ui/UserAvatar'
import type { Profile } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  GRID_END_HOUR,
  GRID_START_HOUR,
  HOUR_HEIGHT_PX,
  eventOccursOnDay,
  getEventEndTime,
  isSameCalendarDay,
  isEventUpcoming,
  layoutDayEvents,
  formatHourLabel,
  weekOffsetForDate,
} from '@/lib/calendar/calendarHelpers'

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

function formatDuration(ms: number) {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.replace('#', '')
  const r = parseInt(h.substring(0, 2), 16)
  const g = parseInt(h.substring(2, 4), 16)
  const b = parseInt(h.substring(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const HOURS = Array.from({ length: GRID_END_HOUR - GRID_START_HOUR }, (_, i) => GRID_START_HOUR + i)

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
  const { t, locale } = useTranslation()
  const scrollRef = useRef<HTMLDivElement>(null)
  const todayKey = useMemo(() => new Date().toDateString(), [])
  const today = useMemo(() => new Date(todayKey), [todayKey])

  const weekStart = useMemo(() => addDays(getMonday(today), weekOffset * 7), [today, weekOffset])
  const weekDays = useMemo(() => Array.from({ length: dayCount }, (_, i) => addDays(weekStart, i)), [weekStart, dayCount])

  const loc = locale === 'ar' ? 'ar' : locale === 'fr' ? 'fr' : 'en'

  const weekLabel = useMemo(() => {
    const end = addDays(weekStart, dayCount - 1)
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
    return `${weekStart.toLocaleDateString(loc, opts)} – ${end.toLocaleDateString(loc, opts)}`
  }, [weekStart, dayCount, loc])

  const weekEvents = useMemo(
    () => events.filter((e) => weekDays.some((d) => eventOccursOnDay(e, d))),
    [events, weekDays]
  )

  const gridHeight = HOURS.length * HOUR_HEIGHT_PX

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const now = new Date()
    const targetMin = now.getHours() * 60 + now.getMinutes()
    const scrollTop = Math.max(0, (targetMin / 60) * HOUR_HEIGHT_PX - el.clientHeight / 3)
    el.scrollTop = scrollTop
  }, [weekOffset])

  const weekTotalMs = useMemo(
    () =>
      weekEvents.reduce((acc, e) => {
        const s = new Date(e.start_time).getTime()
        return acc + (getEventEndTime(e).getTime() - s)
      }, 0),
    [weekEvents]
  )

  const colorBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    weekEvents.forEach((e) => {
      const c = e.color || '#6366f1'
      const s = new Date(e.start_time).getTime()
      map.set(c, (map.get(c) || 0) + (getEventEndTime(e).getTime() - s))
    })
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [weekEvents])

  const todayEvents = useMemo(
    () =>
      events
        .filter((e) => eventOccursOnDay(e, today))
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()),
    [events, today]
  )

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => isEventUpcoming(e))
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
        .slice(0, 6),
    [events]
  )

  const dayHours = useMemo(
    () =>
      weekDays.map((day) => {
        const dayEvts = weekEvents.filter((e) => eventOccursOnDay(e, day))
        return dayEvts.reduce((acc, e) => {
          const s = new Date(e.start_time).getTime()
          return acc + (getEventEndTime(e).getTime() - s)
        }, 0)
      }),
    [weekDays, weekEvents]
  )

  const formatEventTime = (evt: Event) => {
    const start = new Date(evt.start_time)
    const end = getEventEndTime(evt)
    const startStr = start.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
    const endStr = end.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
    return `${startStr} – ${endStr}`
  }

  return (
    <div className="flex flex-col xl:flex-row gap-4 items-start">
      <div className="xl:hidden studio-panel p-4 space-y-3 order-first w-full">
        <p className="section-label flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" /> {t('common.today')}
        </p>
        {todayEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground py-1">{t('calendar.noEventsToday')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {todayEvents.map((evt) => (
              <button
                key={`${evt.id}-${evt.start_time}`}
                type="button"
                onClick={() => {
                  onWeekChange(weekOffsetForDate(new Date(evt.start_time)))
                  onEventClick(evt)
                }}
                className="text-left p-3 rounded-xl border border-border/60 bg-secondary/20 hover:bg-secondary/40 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: evt.color || '#6366f1' }} />
                  <p className="text-sm font-semibold truncate">{evt.title}</p>
                </div>
                <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1 pl-4">
                  <Clock className="h-3 w-3" />
                  {formatEventTime(evt)}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 studio-panel overflow-hidden order-2 xl:order-none flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-4 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => onWeekChange(weekOffset - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => onWeekChange(weekOffset + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <div className="ml-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{weekLabel}</p>
              <p className="text-[10px] text-muted-foreground">{t('calendar.weekTotal', { duration: formatDuration(weekTotalMs) })} · {t('calendar.fullDayScroll')}</p>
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
                {t('calendar.fiveDays')}
              </button>
              <button
                type="button"
                onClick={() => onDayCountChange(7)}
                className={cn(
                  'px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors',
                  dayCount === 7 ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t('calendar.sevenDays')}
              </button>
            </div>
            <Button variant="outline" size="sm" className="h-8 text-xs rounded-lg" onClick={() => onWeekChange(0)}>
              {t('common.today')}
            </Button>
          </div>
        </div>

        {colorBreakdown.length > 0 && (
          <div className="px-4 py-2 border-b border-border/60 shrink-0">
            <div className="flex h-2 rounded-full overflow-hidden gap-px">
              {colorBreakdown.map(([color, ms]) => (
                <motion.div
                  key={color}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  className="h-full origin-left"
                  style={{ flex: ms, backgroundColor: color }}
                  title={formatDuration(ms)}
                />
              ))}
            </div>
          </div>
        )}

        <div
          ref={scrollRef}
          className="w-full overflow-auto flex-1 min-h-[420px] max-h-[min(78vh,900px)]"
        >
          <div className="min-w-[640px] lg:min-w-0">
            <div
              className="grid border-b border-border/60 sticky top-0 z-20 bg-card/95 backdrop-blur-sm"
              style={{ gridTemplateColumns: `58px repeat(${dayCount}, 1fr)` }}
            >
              <div className="p-2" />
              {weekDays.map((day, i) => {
                const isToday = isSameCalendarDay(day, today)
                return (
                  <div
                    key={day.toISOString()}
                    className={cn('p-2 text-center border-l border-border/40', isToday && 'bg-indigo-500/5')}
                  >
                    <p className={cn('text-lg font-semibold font-mono', isToday && 'text-indigo-500')}>{day.getDate()}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                      {day.toLocaleDateString(loc, { weekday: 'short' })}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      {dayHours[i] > 0 ? formatDuration(dayHours[i]) : '—'}
                    </p>
                  </div>
                )
              })}
            </div>

            <div className="grid relative border-b border-border/40" style={{ gridTemplateColumns: `58px repeat(${dayCount}, 1fr)` }}>
              <div className="relative border-r border-border/40 bg-card/50" style={{ height: gridHeight }}>
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="absolute left-0 right-0 text-[10px] text-muted-foreground font-mono pr-1 text-right border-t border-border/20 whitespace-nowrap overflow-hidden"
                    style={{ top: (h - GRID_START_HOUR) * HOUR_HEIGHT_PX, height: HOUR_HEIGHT_PX, lineHeight: `${HOUR_HEIGHT_PX}px` }}
                  >
                    {formatHourLabel(h, locale)}
                  </div>
                ))}
              </div>

              {weekDays.map((day) => {
                const isToday = isSameCalendarDay(day, today)
                const layouted = layoutDayEvents(weekEvents, day)

                return (
                  <div
                    key={day.toISOString()}
                    className={cn('relative border-l border-border/40', isToday && 'bg-indigo-500/[0.03]')}
                    style={{ height: gridHeight }}
                  >
                    {HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => onSlotClick(day, h)}
                        className="absolute left-0 right-0 border-t border-border/25 hover:bg-indigo-500/5 transition-colors"
                        style={{
                          top: (h - GRID_START_HOUR) * HOUR_HEIGHT_PX,
                          height: HOUR_HEIGHT_PX,
                        }}
                        aria-label={`${day.toLocaleDateString(loc)} ${formatHourLabel(h, locale)}`}
                      />
                    ))}

                    {isToday && (() => {
                      const now = new Date()
                      const top = ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR_HEIGHT_PX
                      return (
                        <div className="absolute left-0 right-0 z-30 pointer-events-none" style={{ top }}>
                          <div className="flex items-center">
                            <div className="h-2 w-2 rounded-full bg-rose-500 -ml-1 shrink-0 shadow-sm shadow-rose-500/50" />
                            <div className="flex-1 h-0.5 bg-rose-500/80" />
                          </div>
                        </div>
                      )
                    })()}

                    {layouted.map(({ event: evt, column, totalColumns, top, height, continuesFromPreviousDay, continuesToNextDay }, idx) => {
                      const color = evt.color || '#6366f1'
                      const widthPct = 100 / totalColumns
                      const leftPct = column * widthPct

                      return (
                        <motion.button
                          key={`${evt.id}-${day.toISOString()}`}
                          type="button"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02, duration: 0.2 }}
                          onClick={(e) => {
                            e.stopPropagation()
                            onEventClick(evt)
                          }}
                          className="absolute rounded-md overflow-hidden text-left z-10 group border-l-[3px] shadow-sm hover:shadow-md hover:z-20 transition-shadow"
                          style={{
                            top,
                            height,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                            backgroundColor: hexToRgba(color, 0.18),
                            borderLeftColor: color,
                          }}
                        >
                          <div className="p-1.5 h-full flex flex-col min-h-0">
                            {(continuesFromPreviousDay || continuesToNextDay) && (
                              <p className="text-[8px] uppercase tracking-wide text-muted-foreground/80 truncate">
                                {continuesFromPreviousDay && continuesToNextDay
                                  ? t('calendar.continuesAllDay')
                                  : continuesFromPreviousDay
                                    ? t('calendar.continuedFromYesterday')
                                    : t('calendar.continuesTomorrow')}
                              </p>
                            )}
                            <p className="text-[11px] font-semibold text-foreground leading-tight line-clamp-2">
                              {evt.title}
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                              {formatEventTime(evt)}
                            </p>
                            {height >= 56 && evt.location && (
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

      <div className="xl:w-72 shrink-0 space-y-4 order-3 w-full xl:w-72">
        <div className="studio-panel p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-indigo-500" />
            <p className="text-sm font-semibold">{t('calendar.thisWeek')}</p>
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
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">{t('calendar.scheduledThisWeek', { n: weekEvents.length })}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {formatDuration(weekTotalMs)} {t('calendar.totalTime')}
              </p>
            </div>
          </div>
        </div>

        <div className="studio-panel p-4 space-y-3">
          <p className="section-label flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> {t('common.today')}
          </p>
          {todayEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">{t('calendar.noEventsToday')}</p>
          ) : (
            <div className="space-y-2">
              {todayEvents.map((evt) => (
                <button
                  key={`${evt.id}-side`}
                  type="button"
                  onClick={() => {
                    onWeekChange(weekOffsetForDate(new Date(evt.start_time)))
                    onEventClick(evt)
                  }}
                  className="w-full text-left p-2.5 rounded-lg interactive-row"
                >
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: evt.color || '#6366f1' }} />
                    <p className="text-xs font-medium truncate">{evt.title}</p>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 pl-4">
                    <Clock className="h-2.5 w-2.5" />
                    {formatEventTime(evt)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="studio-panel p-4 space-y-3">
          <p className="section-label">{t('calendar.upcoming')}</p>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">{t('calendar.nothingScheduled')}</p>
          ) : (
            <div className="space-y-2">
              {upcomingEvents.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => {
                    onWeekChange(weekOffsetForDate(new Date(evt.start_time)))
                    onEventClick(evt)
                  }}
                  className="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-secondary/50 transition-colors"
                >
                  <div className="h-8 w-1 rounded-full shrink-0 mt-0.5" style={{ backgroundColor: evt.color || '#6366f1' }} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{evt.title}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(evt.start_time).toLocaleDateString(loc, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono">{formatEventTime(evt)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {members.length > 0 && (
          <div className="studio-panel p-4 space-y-3">
            <p className="section-label">{t('dashboard.family')}</p>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-secondary/60 text-[10px]">
                  <UserAvatar
                    userId={m.user_id}
                    name={m.full_name}
                    src={m.avatar_url}
                    className="h-5 w-5"
                    fallbackClassName="bg-indigo-600 text-white text-[8px]"
                  />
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
