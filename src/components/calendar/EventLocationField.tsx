'use client'

import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Label } from '@/components/ui/label'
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
        <div className="flex items-center gap-3 shrink-0">
          {trimmed && (
            <>
              <button
                type="button"
                onClick={() => setShowMap((p) => !p)}
                className="text-[10px] font-medium text-muted-foreground hover:text-indigo-500 transition-colors"
              >
                {showMap ? t('calendar.hideMap') : t('calendar.previewMap')}
              </button>
              <button
                type="button"
                onClick={() => window.open(mapsUrl, '_blank', 'noopener,noreferrer')}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-indigo-500 hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                {t('calendar.openInMaps')}
              </button>
            </>
          )}
        </div>
      </div>

      <LocationPicker
        value={{ label: value }}
        onChange={(loc) => onChange(loc.label)}
        placeholder={t('calendar.locationPlaceholder')}
      />

      {trimmed && showMap && (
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
  )
}
