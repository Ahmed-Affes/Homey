'use client'

import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import { LocationPicker } from '@/components/location/LocationPicker'

interface EventLocationFieldProps {
  value: string
  onChange: (value: string) => void
  className?: string
}

export function EventLocationField({ value, onChange, className }: EventLocationFieldProps) {
  const { t } = useTranslation()
  const [showMap, setShowMap] = useState(false)
  const trimmed = value.trim()
  const mapsUrl = trimmed ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}` : ''
  const embedUrl = trimmed ? `https://maps.google.com/maps?q=${encodeURIComponent(trimmed)}&z=15&output=embed` : ''

  return (
    <div className={cn('space-y-2 min-w-0', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-medium shrink-0">
          {t('calendar.location')} <span className="text-muted-foreground font-normal">({t('common.optional')})</span>
        </Label>
        {trimmed && (
          <button
            type="button"
            onClick={() => setShowMap((p) => !p)}
            className="text-[10px] font-medium text-indigo-500 hover:underline shrink-0"
          >
            {showMap ? t('calendar.hideMap') : t('calendar.previewMap')}
          </button>
        )}
      </div>

      <LocationPicker
        value={{ label: value }}
        onChange={(loc) => onChange(loc.label)}
        placeholder={t('calendar.locationPlaceholder')}
      />

      {trimmed && (
        <div className="space-y-2 min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 text-xs gap-1.5 rounded-lg w-full min-w-0"
            onClick={() => window.open(mapsUrl, '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('calendar.openInMaps')}</span>
          </Button>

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
