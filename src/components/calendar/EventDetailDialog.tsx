'use client'

import Link from 'next/link'
import {
  CalendarDays,
  Clock,
  MapPin,
  ExternalLink,
  Edit2,
  Trash2,
  Users,
  FileText,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { Event, Profile } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'

interface EventDetailDialogProps {
  event: Event | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  canEdit?: boolean
  canDelete?: boolean
  onEdit: (event: Event) => void
  onDelete: (eventId: string) => void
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
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: EventDetailDialogProps) {
  const { t } = useTranslation()
  if (!event) return null

  const color = event.color || '#6366f1'
  const start = new Date(event.start_time)
  const end = event.end_time ? new Date(event.end_time) : null
  const sameDay = !end || start.toDateString() === end.toDateString()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-0 gap-0 max-w-[min(100%-2rem,28rem)] overflow-hidden [&_[data-slot=dialog-close]]:top-5 [&_[data-slot=dialog-close]]:right-5"
        showCloseButton
      >
        <div className="flex min-h-0">
          <div className="w-1 shrink-0 self-stretch" style={{ backgroundColor: color }} aria-hidden />
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Header */}
            <div className="px-6 pt-6 pb-5 border-b border-border/60">
              <div className="flex items-center gap-2 mb-3 pr-10">
                <Badge variant="outline" className="text-[10px] font-medium border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                  {t('calendar.event')}
                </Badge>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {formatDuration(event.start_time, event.end_time)}
                </span>
              </div>
              <h2 className="text-xl font-semibold leading-snug pr-2">{event.title}</h2>
              <p className="text-sm text-muted-foreground mt-1.5">
                {start.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </p>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4 overflow-y-auto max-h-[50dvh]">
              <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 flex gap-4">
                <div
                  className="shrink-0 w-14 h-14 rounded-xl flex flex-col items-center justify-center text-white"
                  style={{ backgroundColor: color }}
                >
                  <span className="text-[9px] font-semibold uppercase opacity-90">
                    {start.toLocaleDateString(undefined, { month: 'short' })}
                  </span>
                  <span className="text-2xl font-bold font-mono leading-none">{start.getDate()}</span>
                </div>
                <div className="min-w-0 space-y-1.5 flex-1 py-0.5">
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

              {event.location && (
                <div className="rounded-xl border border-border/60 bg-secondary/30 overflow-hidden">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-4 flex items-start gap-3 hover:bg-secondary/50 transition-colors group"
                  >
                    <div className="h-9 w-9 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin className="h-4 w-4 text-indigo-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t('calendar.location')}</p>
                      <p className="text-sm font-medium group-hover:text-indigo-500 transition-colors break-words">{event.location}</p>
                    </div>
                    <ExternalLink className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                  </a>
                  <div className="aspect-[2/1] w-full border-t border-border/60 bg-secondary/40">
                    <iframe
                      title="Event location map"
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(event.location)}&z=15&output=embed`}
                      className="h-full w-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                </div>
              )}

              {event.description && (
                <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <FileText className="h-3 w-3" /> {t('calendar.notes')}
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">{event.description}</p>
                </div>
              )}

              {members.length > 0 && (
                <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 space-y-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Users className="h-3 w-3" /> {t('calendar.household')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {members.slice(0, 6).map((m) => (
                      <Link key={m.id} href={`/profile/${m.user_id}`}>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-background/60 border border-border/60 hover:border-indigo-500/30 transition-colors">
                          <UserAvatar
                            userId={m.user_id}
                            name={m.full_name}
                            src={m.avatar_url}
                            className="h-5 w-5"
                            fallbackClassName="bg-indigo-600 text-white text-[8px]"
                          />
                          <span className="text-[11px] font-medium">{m.full_name?.split(' ')[0]}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {(canEdit || canDelete) && (
              <div className="px-6 py-4 border-t border-border/60 flex gap-3 bg-secondary/20">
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
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
