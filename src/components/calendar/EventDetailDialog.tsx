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
import { Dialog, DialogContent } from '@/components/ui/dialog'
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
      <DialogContent className="p-0 overflow-hidden rounded-2xl max-w-md border-0 gap-0" showCloseButton>
        {/* Color header */}
        <div className="relative px-5 pt-5 pb-6 text-white overflow-hidden" style={{ backgroundColor: color }}>
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />
          <div className="relative space-y-3">
            <Badge className="bg-white/20 text-white border-white/30 text-[10px] hover:bg-white/20">
              Calendar event
            </Badge>
            <h2 className="text-xl sm:text-2xl font-semibold leading-tight pr-8">{event.title}</h2>
            <p className="text-sm text-white/80 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              {formatDuration(event.start_time, event.end_time)} ·{' '}
              {start.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4 bg-background">
          {/* Date & time card */}
          <div className="studio-panel p-4 flex gap-4">
            <div
              className="shrink-0 w-14 rounded-xl flex flex-col items-center justify-center py-2 text-white"
              style={{ backgroundColor: color }}
            >
              <span className="text-[10px] font-medium uppercase opacity-90">
                {start.toLocaleDateString(undefined, { month: 'short' })}
              </span>
              <span className="text-2xl font-bold font-mono leading-none">{start.getDate()}</span>
              <span className="text-[9px] opacity-80">{start.toLocaleDateString(undefined, { weekday: 'short' })}</span>
            </div>
            <div className="min-w-0 space-y-1.5 flex-1">
              <p className="text-sm font-medium">
                {sameDay
                  ? start.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
                  : `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end?.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
              </p>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-indigo-500 shrink-0" />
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
              className="studio-panel p-4 flex items-start gap-3 hover:border-indigo-500/30 transition-colors group"
            >
              <div className="h-9 w-9 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0">
                <MapPin className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] section-label mb-0.5">Location</p>
                <p className="text-sm font-medium group-hover:text-indigo-500 transition-colors truncate">{event.location}</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
            </a>
          )}

          {event.description && (
            <div className="studio-panel p-4 space-y-2">
              <p className="section-label flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Notes
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{event.description}</p>
            </div>
          )}

          {members.length > 0 && (
            <div className="studio-panel p-4 space-y-3">
              <p className="section-label flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> Household
              </p>
              <div className="flex flex-wrap gap-2">
                {members.slice(0, 6).map((m) => (
                  <Link key={m.id} href={`/profile/${m.user_id}`}>
                    <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-secondary/60 hover:bg-secondary transition-colors">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={m.avatar_url || ''} />
                        <AvatarFallback className="bg-indigo-600 text-white text-[9px]">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="text-xs font-medium">{m.full_name?.split(' ')[0]}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1 rounded-lg gap-2" onClick={() => onEdit(event)}>
              <Edit2 className="h-4 w-4" /> Edit
            </Button>
            <Button
              variant="outline"
              className="rounded-lg gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
              onClick={() => onDelete(event.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
