'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Sparkles, PartyPopper, CalendarHeart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Event } from '@/types/database'
import { eventOccursOnDay } from '@/lib/calendar/calendarHelpers'

const DISMISS_PREFIX = 'homey-important-alert-dismissed'

function dismissKey(eventId: string, day: string) {
  return `${DISMISS_PREFIX}:${eventId}:${day}`
}

function isDismissed(eventId: string, day: string) {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(dismissKey(eventId, day)) === '1'
}

function markDismissed(eventId: string, day: string) {
  localStorage.setItem(dismissKey(eventId, day), '1')
}

function todayKey() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function ImportantEventAlert() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold } = useHouseholdStore()
  const [queue, setQueue] = useState<Event[]>([])
  const [current, setCurrent] = useState<Event | null>(null)
  const day = useMemo(() => todayKey(), [])

  const loadTodayImportant = useCallback(async () => {
    if (!currentHousehold?.id) return

    const { data } = await supabase
      .from('events')
      .select('*')
      .eq('household_id', currentHousehold.id)
      .eq('is_important', true)
      .order('start_time', { ascending: true })

    if (!data) return

    const today = new Date()
    const due = (data as Event[]).filter(
      (evt) => eventOccursOnDay(evt, today) && !isDismissed(evt.id, day)
    )
    setQueue(due)
    setCurrent((prev) => prev ?? due[0] ?? null)
  }, [currentHousehold?.id, day, supabase])

  useEffect(() => {
    void loadTodayImportant()
  }, [loadTodayImportant])

  useEffect(() => {
    if (!currentHousehold?.id) return

    void fetch('/api/calendar/sync-birthdays', { method: 'POST' })
      .then(() => loadTodayImportant())
      .catch(() => {})

    const channel = supabase
      .channel(`important_events_${currentHousehold.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events', filter: `household_id=eq.${currentHousehold.id}` },
        () => { void loadTodayImportant() }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [currentHousehold?.id, loadTodayImportant, supabase])

  const dismissCurrent = () => {
    if (!current) return
    markDismissed(current.id, day)
    const remaining = queue.filter((e) => e.id !== current.id)
    setQueue(remaining)
    setCurrent(remaining[0] ?? null)
  }

  if (!current) return null

  const isBirthday = current.event_kind === 'birthday'
  const Icon = isBirthday ? PartyPopper : Sparkles

  return (
    <Dialog open={!!current} modal>
      <DialogContent
        showCloseButton={false}
        className={cn(
          'max-w-md sm:max-w-lg gap-0 p-0 overflow-hidden border-0',
          'bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-2xl'
        )}
      >
        <div className="px-6 pt-8 pb-6 text-center space-y-4 relative overflow-hidden">
          <div className="absolute inset-0 opacity-30 pointer-events-none bg-[radial-gradient(circle_at_20%_20%,white_0%,transparent_45%),radial-gradient(circle_at_80%_30%,white_0%,transparent_40%)]" />
          <div className="relative mx-auto h-16 w-16 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center ring-2 ring-white/30">
            <Icon className="h-8 w-8 text-amber-200" />
          </div>
          <div className="relative space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
              {t('calendar.importantAlertBadge')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight">{current.title}</h2>
            <p className="text-sm text-white/85 leading-relaxed max-w-sm mx-auto">
              {isBirthday
                ? t('calendar.importantBirthdayMessage')
                : t('calendar.importantEventMessage')}
            </p>
          </div>
        </div>

        <div className="px-6 pb-6 flex flex-col sm:flex-row gap-2 bg-black/10">
          <Button
            type="button"
            variant="secondary"
            className="flex-1 h-11 bg-white/95 text-indigo-700 hover:bg-white font-semibold gap-2"
            onClick={dismissCurrent}
          >
            {t('calendar.importantAlertDismiss')}
          </Button>
          <Link
            href={`/calendar?event=${current.id}`}
            onClick={dismissCurrent}
            className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-md bg-white/15 hover:bg-white/25 text-white border border-white/25 font-semibold text-sm transition-colors"
          >
            <CalendarHeart className="h-4 w-4" />
            {t('calendar.importantAlertView')}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}
