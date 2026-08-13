'use client'

import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'
import { cn } from '@/lib/utils'

type LocationPin = {
  id: string
  title: string | null
  memory_date: string
  latitude: number
  longitude: number
  location_name: string | null
  media_url: string
}

interface MemoryMapViewProps {
  onSelect: (id: string) => void
  className?: string
}

export function MemoryMapView({ onSelect, className }: MemoryMapViewProps) {
  const { t, locale } = useTranslation()
  const [locations, setLocations] = useState<LocationPin[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<LocationPin | null>(null)

  useEffect(() => {
    void fetch('/api/memories/locations')
      .then((r) => r.json())
      .then((json) => setLocations(json.locations ?? []))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className={cn('studio-panel rounded-2xl h-48 animate-pulse', className)} />
  }

  if (locations.length === 0) {
    return (
      <div className={cn('studio-panel rounded-2xl p-8 text-center', className)}>
        <MapPin className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">{t('memories.noLocations')}</p>
      </div>
    )
  }

  const center = selected ?? locations[0]
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${center.longitude - 0.05}%2C${center.latitude - 0.03}%2C${center.longitude + 0.05}%2C${center.latitude + 0.03}&layer=mapnik&marker=${center.latitude}%2C${center.longitude}`

  return (
    <div className={cn('studio-panel overflow-hidden rounded-2xl', className)}>
      <iframe
        title={t('memories.mapTitle')}
        src={mapUrl}
        className="w-full h-[220px] border-0"
        loading="lazy"
      />
      <div className="p-3 border-t border-border/60 flex gap-2 overflow-x-auto">
        {locations.slice(0, 12).map((loc) => (
          <button
            key={loc.id}
            type="button"
            onClick={() => {
              setSelected(loc)
              onSelect(loc.id)
            }}
            className={cn(
              'shrink-0 flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors',
              selected?.id === loc.id
                ? 'border-indigo-500/30 bg-indigo-500/10'
                : 'border-border/60 hover:bg-secondary/50'
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={loc.media_url} alt="" className="h-8 w-8 rounded object-cover" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium truncate max-w-[100px]">
                {loc.title || loc.location_name || t('memories.untitled')}
              </p>
              <p className="text-[9px] text-muted-foreground">
                {new Date(loc.memory_date).toLocaleDateString(locale, { month: 'short', year: 'numeric' })}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
