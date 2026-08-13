'use client'

import { ExternalLink, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'

interface LocationMapPreviewProps {
  label?: string | null
  lat?: number | null
  lng?: number | null
  className?: string
  /** Fixed height in px — used for compact embeds */
  height?: number
  showHeader?: boolean
  /** Stretch map to fill parent height (no aspect ratio) */
  fill?: boolean
}

function buildMapsUrls(label: string | null | undefined, lat?: number | null, lng?: number | null) {
  const hasCoords = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
  const trimmed = label?.trim()

  const searchUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
    : trimmed
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`
      : null

  const embedUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${lng! - 0.025}%2C${lat! - 0.018}%2C${lng! + 0.025}%2C${lat! + 0.018}&layer=mapnik&marker=${lat}%2C${lng}`
    : trimmed
      ? `https://maps.google.com/maps?q=${encodeURIComponent(trimmed)}&z=15&output=embed`
      : null

  return { hasCoords, searchUrl, embedUrl, displayLabel: trimmed || (hasCoords ? `${lat!.toFixed(4)}, ${lng!.toFixed(4)}` : null) }
}

export function LocationMapPreview({
  label,
  lat,
  lng,
  className,
  height,
  showHeader = true,
  fill = false,
}: LocationMapPreviewProps) {
  const { t } = useTranslation()
  const { searchUrl, embedUrl, displayLabel } = buildMapsUrls(label, lat, lng)

  if (!embedUrl) return null

  return (
    <div className={cn('rounded-xl border border-border/60 overflow-hidden bg-secondary/30', fill && 'flex flex-col h-full min-h-0', className)}>
      {showHeader && displayLabel && searchUrl && (
        <a
          href={searchUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-border/50 hover:bg-secondary/50 transition-colors group min-w-0 shrink-0"
        >
          <div className="h-7 w-7 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0">
            <MapPin className="h-3.5 w-3.5 text-indigo-500" />
          </div>
          <span className="text-sm font-medium truncate flex-1 group-hover:text-indigo-500 transition-colors">
            {displayLabel}
          </span>
          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        </a>
      )}
      <div
        className={cn('w-full bg-secondary/40', fill ? 'flex-1 min-h-0' : !height && 'aspect-[16/10]')}
        style={height ? { height } : undefined}
      >
        <iframe
          title={t('memories.mapTitle')}
          src={embedUrl}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  )
}

export function hasLocationData(label?: string | null, lat?: number | null, lng?: number | null) {
  const hasCoords = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
  return hasCoords || !!label?.trim()
}
