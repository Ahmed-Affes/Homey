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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import type { Event, Profile } from '@/types/database'

interface EventDetailDialogProps {
  event: Event | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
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
  onEdit,
  onDelete,
}: EventDetailDialogProps) {
  if (!event) return null

  const color = event.color || '#6366f1'
  const start = new Date(event.start_time)
  const end = event.end_time ? new Date(event.end_time) : null
  const sameDay = !end || start.toDateString() === end.toDateString()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 gap-0 max-w-md overflow-hidden" showCloseButton>
        <div className="flex">
          <div className="w-1.5 shrink-0" style={{ backgroundColor: color }} aria-hidden />
          <div className="flex-1 min-w-0">
            <DialogHeader className="px-5 pt-5 pb-4 border-b-0">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-[10px] font-medium border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                  Event
                </Badge>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {formatDuration(event.start_time, event.end_time)}
                </span>
              </div>
              <DialogTitle className="text-xl font-semibold pr-8">{event.title}</DialogTitle>
              <DialogDescription className="text-sm">
                {start.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </DialogDescription>
            </DialogHeader>

            <div className="px-5 pb-5 space-y-3">
              {/* Schedule */}
              <div className="studio-panel p-4 flex gap-4">
                <div
                  className="shrink-0 w-12 rounded-lg flex flex-col items-center justify-center py-2 text-white"
                  style={{ backgroundColor: color }}
                >
                  <span className="text-[9px] font-medium uppercase opacity-90">
                    {start.toLocaleDateString(undefined, { month: 'short' })}
                  </span>
                  <span className="text-xl font-bold font-mono leading-none">{start.getDate()}</span>
                </div>
                <div className="min-w-0 space-y-1 flex-1">
                  <p className="text-sm font-medium">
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
                <a
                  href={`https://maps.google.com/?q=${encodeURIComponent(event.location)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="studio-panel p-3.5 flex items-center gap-3 hover:border-indigo-500/30 transition-colors group"
                >
                  <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0">
                    <MapPin className="h-4 w-4 text-indigo-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="section-label mb-0.5">Location</p>
                    <p className="text-sm font-medium group-hover:text-indigo-500 transition-colors truncate">{event.location}</p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </a>
              )}

              {event.description && (
                <div className="studio-panel p-3.5 space-y-1.5">
                  <p className="section-label flex items-center gap-1.5">
                    <FileText className="h-3 w-3" /> Notes
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{event.description}</p>
                </div>
              )}

              {members.length > 0 && (
                <div className="studio-panel p-3.5 space-y-2.5">
                  <p className="section-label flex items-center gap-1.5">
                    <Users className="h-3 w-3" /> Household
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {members.slice(0, 6).map((m) => (
                      <Link key={m.id} href={`/profile/${m.user_id}`}>
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-secondary/60 hover:bg-secondary transition-colors">
                          <Avatar className="h-5 w-5">
                            <AvatarImage src={m.avatar_url || ''} />
                            <AvatarFallback className="bg-indigo-600 text-white text-[8px]">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="text-[11px] font-medium">{m.full_name?.split(' ')[0]}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="px-5 pb-5 pt-0 border-t-0 bg-transparent">
              <Button variant="outline" className="flex-1 rounded-lg gap-2 h-10" onClick={() => onEdit(event)}>
                <Edit2 className="h-4 w-4" /> Edit
              </Button>
              <Button
                variant="outline"
                className={cn('rounded-lg gap-2 h-10 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30')}
                onClick={() => onDelete(event.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
