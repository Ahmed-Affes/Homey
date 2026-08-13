'use client'

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import { LocationPicker } from '@/components/location/LocationPicker'
import { LocationMapPreview } from '@/components/location/LocationMapPreview'

interface EventLocationFieldProps {
  value: string
  onChange: (value: string) => void
  className?: string
}

export function EventLocationField({ value, onChange, className }: EventLocationFieldProps) {
  const { t } = useTranslation()
  const [showMap, setShowMap] = useState(false)
  const trimmed = value.trim()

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
            className="text-[10px] font-medium text-muted-foreground hover:text-indigo-500 transition-colors"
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

      {trimmed && showMap && (
        <LocationMapPreview label={value} height={160} />
      )}
    </div>
  )
}
