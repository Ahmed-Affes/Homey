'use client'

import { useMemo, useState, useRef, useEffect } from 'react'
import { Search, CalendarSearch, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Event, Profile } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import { searchEvents, getEventEndTime } from '@/lib/calendar/calendarHelpers'

interface CalendarEventSearchProps {
  events: Event[]
  members: Profile[]
  onSelectEvent: (event: Event) => void
  onJumpToDate: (date: Date) => void
}

export function CalendarEventSearch({ events, members, onSelectEvent, onJumpToDate }: CalendarEventSearchProps) {
  const { t, locale } = useTranslation()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [dateJump, setDateJump] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)
  const loc = locale === 'ar' ? 'ar' : locale === 'fr' ? 'fr' : 'en'

  const results = useMemo(() => {
    const matched = searchEvents(events, query, members)
    return matched
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
      .slice(0, 8)
  }, [events, query, members])

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const formatWhen = (evt: Event) => {
    const start = new Date(evt.start_time)
    const end = getEventEndTime(evt)
    const dateStr = start.toLocaleDateString(loc, { weekday: 'short', month: 'short', day: 'numeric' })
    const timeStr = `${start.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })} – ${end.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`
    return `${dateStr} · ${timeStr}`
  }

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <div ref={wrapRef} className="relative flex-1 min-w-0">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder={t('calendar.searchPlaceholder')}
          className="pl-9 pr-9 h-10 rounded-xl bg-secondary/30 border-border/60"
        />
        {query && (
          <button
            type="button"
            onClick={() => { setQuery(''); setOpen(false) }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {open && query.trim() && (
          <div className="absolute z-40 top-full mt-1.5 left-0 right-0 rounded-xl border border-border/70 bg-card shadow-xl overflow-hidden">
            {results.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted-foreground">{t('calendar.searchNoResults')}</p>
            ) : (
              <ul className="max-h-64 overflow-auto py-1">
                {results.map((evt) => (
                  <li key={evt.id}>
                    <button
                      type="button"
                      className="w-full text-left px-4 py-2.5 hover:bg-secondary/50 transition-colors flex items-start gap-2.5"
                      onClick={() => {
                        onSelectEvent(evt)
                        setOpen(false)
                        setQuery('')
                      }}
                    >
                      <div className="h-2.5 w-2.5 rounded-full shrink-0 mt-1.5" style={{ backgroundColor: evt.color || '#6366f1' }} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{evt.title}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{formatWhen(evt)}</p>
                        {evt.location && (
                          <p className="text-[10px] text-muted-foreground truncate">{evt.location}</p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <CalendarSearch className="h-4 w-4 text-muted-foreground hidden sm:block" />
        <Input
          type="date"
          value={dateJump}
          onChange={(e) => setDateJump(e.target.value)}
          className="h-10 w-full sm:w-36 rounded-xl bg-secondary/30 border-border/60"
          aria-label={t('calendar.jumpToDate')}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-10 rounded-xl shrink-0"
          disabled={!dateJump}
          onClick={() => {
            if (!dateJump) return
            onJumpToDate(new Date(`${dateJump}T12:00:00`))
            setDateJump('')
          }}
        >
          {t('calendar.goToDate')}
        </Button>
      </div>
    </div>
  )
}
