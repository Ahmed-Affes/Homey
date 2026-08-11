'use client'

import { useState } from 'react'
import { MapPin, ExternalLink, Navigation } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface EventLocationFieldProps {
  value: string
  onChange: (value: string) => void
  className?: string
}

export function EventLocationField({ value, onChange, className }: EventLocationFieldProps) {
  const [showMap, setShowMap] = useState(false)
  const trimmed = value.trim()
  const mapsUrl = trimmed ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}` : ''
  const embedUrl = trimmed ? `https://maps.google.com/maps?q=${encodeURIComponent(trimmed)}&z=15&output=embed` : ''

  return (
    <div className={cn('space-y-2 min-w-0', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-medium shrink-0">
          Location <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        {trimmed && (
          <button
            type="button"
            onClick={() => setShowMap((p) => !p)}
            className="text-[10px] font-medium text-indigo-500 hover:underline shrink-0"
          >
            {showMap ? 'Hide map' : 'Preview map'}
          </button>
        )}
      </div>

      <div className="relative min-w-0">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500 pointer-events-none" />
        <Input
          placeholder="Address, place name, or venue"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pl-9 h-10 min-w-0"
          title={trimmed || undefined}
        />
      </div>

      {trimmed && (
        <div className="space-y-2 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs gap-1.5 rounded-lg w-full min-w-0"
              onClick={() => window.open(mapsUrl, '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Open in Maps</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs gap-1.5 rounded-lg w-full min-w-0 text-indigo-500 border-indigo-500/30"
              onClick={() => {
                if (navigator.geolocation && confirm('Use your current location as the event address?')) {
                  navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                      const { latitude, longitude } = pos.coords
                      try {
                        const res = await fetch(
                          `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
                        )
                        const data = await res.json()
                        onChange(data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`)
                      } catch {
                        onChange(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`)
                      }
                    },
                    () => {},
                    { enableHighAccuracy: false, timeout: 8000 }
                  )
                }
              }}
            >
              <Navigation className="h-3.5 w-3.5 shrink-0" />
              Near me
            </Button>
          </div>

          {showMap && (
            <div className="rounded-xl border border-border/60 bg-secondary/30 overflow-hidden min-w-0">
              <div className="aspect-[16/9] w-full bg-secondary/50">
                <iframe
                  title="Location preview"
                  src={embedUrl}
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
