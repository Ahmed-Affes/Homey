'use client'

import {
  CalendarDays,
  Clock,
  Edit2,
  Trash2,
  Users,
  FileText,
  MapPin,
  Sparkles,
  PartyPopper,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { LocationMapPreview } from '@/components/location/LocationMapPreview'
import type { Event, Profile } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  eventParticipantProgress,
  getEventParticipantRecord,
  isEventCreator,
} from '@/lib/calendar/calendarHelpers'

interface EventDetailDialogProps {
  event: Event | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  currentUserId?: string
  canEdit?: boolean
  canDelete?: boolean
  onEdit: (event: Event) => void
  onDelete: (eventId: string) => void
  onRsvp?: (eventId: string, status: 'accepted' | 'declined') => void
  rsvpLoading?: boolean
}

function formatDuration(start: string, end: string | null) {
  const s = new Date(start)
  const e = end ? new Date(end) : new Date(s.getTime() + 3600000)
  const mins = Math.round((e.getTime() - s.getTime()) / 60000)
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export function EventDetailDialog({
  event,
  open,
  onOpenChange,
  members,
  currentUserId,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
  onRsvp,
  rsvpLoading,
}: EventDetailDialogProps) {
  const { t } = useTranslation()
  if (!event) return null

  const participants = event.participants ?? []
  const progress = eventParticipantProgress(participants)
  const myRsvp = getEventParticipantRecord(event, currentUserId)
  const isOrganizer = isEventCreator(event, currentUserId)
  const participantStatus = (status?: string | null) => {
    if (status === 'accepted') return t('calendar.rsvpAccepted')
    if (status === 'declined') return t('calendar.rsvpDeclined')
    return t('calendar.rsvpInvited')
  }

  const color = event.color || '#6366f1'
  const start = new Date(event.start_time)
  const end = event.end_time ? new Date(event.end_time) : null
  const sameDay = !end || start.toDateString() === end.toDateString()
  const hasLocation = !!event.location?.trim()
  const showParticipants = participants.length > 0 || isOrganizer
  const showHousehold = participants.length === 0 && members.length > 0

  const dateCard = (
    <div className="studio-panel p-4 flex gap-4">
      <div
        className="shrink-0 w-14 h-14 rounded-xl flex flex-col items-center justify-center text-white shadow-sm"
        style={{ backgroundColor: color }}
      >
        <span className="text-[9px] font-semibold uppercase opacity-90">
          {start.toLocaleDateString(undefined, { month: 'short' })}
        </span>
        <span className="text-2xl font-bold font-mono leading-none">{start.getDate()}</span>
      </div>
      <div className="min-w-0 space-y-1 flex-1 py-0.5">
        <p className="text-sm font-medium leading-snug">
          {sameDay
            ? start.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
            : `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end?.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
        </p>
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
          {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          {end && ` – ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
        </p>
      </div>
    </div>
  )

  const participantsCard = showParticipants ? (
    <div className="studio-panel p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Users className="h-3 w-3" /> {t('calendar.participants')}
        </p>
        {progress.total > 0 && (
          <Badge variant="secondary" className="text-[9px]">
            {t('calendar.rsvpProgress', { accepted: progress.accepted, total: progress.total })}
          </Badge>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {participants.map((p) => {
          const m = members.find((mem) => mem.user_id === p.user_id) ?? p.profile
          if (!m) return null
          const status = p.status ?? 'invited'
          return (
            <div key={p.user_id} className="flex items-center gap-2.5 rounded-lg border border-border/50 bg-background/40 p-2.5">
              <UserAvatar userId={p.user_id} name={m.full_name} src={m.avatar_url} className="h-8 w-8" fallbackClassName="bg-indigo-600 text-white text-[10px]" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{m.full_name}</p>
                <p className="text-[10px] text-muted-foreground">{participantStatus(status)}</p>
              </div>
            </div>
          )
        })}
      </div>
      {myRsvp && !isOrganizer && onRsvp && (
        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            className="flex-1 h-9 text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
            disabled={rsvpLoading || myRsvp.status === 'accepted'}
            onClick={() => onRsvp(event.id, 'accepted')}
          >
            {t('calendar.acceptInvite')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 h-9 text-xs"
            disabled={rsvpLoading || myRsvp.status === 'declined'}
            onClick={() => onRsvp(event.id, 'declined')}
          >
            {t('calendar.declineInvite')}
          </Button>
        </div>
      )}
      {isOrganizer && progress.invited > 0 && (
        <p className="text-[10px] text-muted-foreground">{t('calendar.organizerWaitingRsvp', { n: progress.invited })}</p>
      )}
    </div>
  ) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'p-0 gap-0 overflow-hidden flex flex-col max-w-none',
          hasLocation
            ? 'w-[min(calc(100vw-2rem),72rem)] sm:max-w-[min(calc(100vw-2rem),72rem)] h-[min(88dvh,720px)]'
            : 'w-[min(calc(100vw-2rem),34rem)] sm:max-w-[min(calc(100vw-2rem),34rem)] h-auto max-h-[88dvh]',
          '[&_[data-slot=dialog-close]]:top-4 [&_[data-slot=dialog-close]]:right-4 [&_[data-slot=dialog-close]]:z-10'
        )}
        showCloseButton
      >
        <div className="shrink-0 flex min-h-0 border-b border-border/60">
          <div className="w-1.5 shrink-0 self-stretch" style={{ backgroundColor: color }} aria-hidden />
          <div className="flex-1 min-w-0 px-5 sm:px-6 py-4 pr-12">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge variant="outline" className="text-[10px] font-medium border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                {t('calendar.event')}
              </Badge>
              {event.is_important && (
                <Badge className="text-[10px] font-medium gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                  {event.event_kind === 'birthday' ? (
                    <PartyPopper className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {t('calendar.importantEvent')}
                </Badge>
              )}
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" /> {formatDuration(event.start_time, event.end_time)}
              </span>
            </div>
            <h2 className="text-xl font-semibold leading-snug">{event.title}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {start.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
        </div>

        {hasLocation ? (
          <div className="flex-1 min-h-0 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <div className="min-h-0 flex flex-col gap-3 p-4 sm:p-5 overflow-y-auto">
              {dateCard}
              {event.description && (
                <div className="studio-panel p-4 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <FileText className="h-3 w-3" /> {t('calendar.notes')}
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">{event.description}</p>
                </div>
              )}
              {participantsCard}
              {showHousehold && (
                <div className="studio-panel p-4 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Users className="h-3 w-3" /> {t('calendar.household')}
                  </p>
                  <p className="text-xs text-muted-foreground">{t('calendar.openToHousehold')}</p>
                </div>
              )}
              <LocationMapPreview label={event.location} className="lg:hidden shrink-0" height={180} />
            </div>
            <div className="hidden lg:flex flex-col min-h-0 border-l border-border/60 bg-secondary/20 p-4">
              <LocationMapPreview label={event.location} fill showHeader />
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-5 space-y-3 overflow-y-auto">
            {dateCard}
            {event.description && (
              <div className="studio-panel p-4 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <FileText className="h-3 w-3" /> {t('calendar.notes')}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">{event.description}</p>
              </div>
            )}
            {participantsCard}
            {showHousehold && (
              <div className="studio-panel p-4 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Users className="h-3 w-3" /> {t('calendar.household')}
                </p>
                <p className="text-xs text-muted-foreground">{t('calendar.openToHousehold')}</p>
              </div>
            )}
            <div className="studio-panel p-4 flex items-center gap-3 text-muted-foreground">
              <div className="h-9 w-9 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                <MapPin className="h-4 w-4 opacity-40" />
              </div>
              <p className="text-xs">{t('calendar.noLocationSet')}</p>
            </div>
          </div>
        )}

        {(canEdit || canDelete) && (
          <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-border/60 flex gap-3 bg-secondary/20">
            {canEdit && (
              <Button variant="outline" className="flex-1 rounded-lg gap-2 h-10" onClick={() => onEdit(event)}>
                <Edit2 className="h-4 w-4" /> {t('common.edit')}
              </Button>
            )}
            {canDelete && (
              <Button
                variant="outline"
                className={cn('rounded-lg h-10 shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30', canEdit ? 'w-10 p-0' : 'flex-1 gap-2 px-4')}
                onClick={() => onDelete(event.id)}
              >
                <Trash2 className="h-4 w-4" />
                {!canEdit && t('common.delete')}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
