'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, MapPin, Navigation } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import { getCurrentLocation, searchPlaces, type ChatLocationPayload } from '@/lib/chat/location'

export type LocationPickerValue = {
  label: string
  address?: string
  lat?: number | null
  lng?: number | null
}

interface LocationPickerProps {
  value: LocationPickerValue
  onChange: (value: LocationPickerValue) => void
  placeholder?: string
  className?: string
  inputClassName?: string
  showNearMe?: boolean
  compact?: boolean
}

function toPickerValue(place: ChatLocationPayload): LocationPickerValue {
  return {
    label: place.address || place.label,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
  }
}

export function LocationPicker({
  value,
  onChange,
  placeholder,
  className,
  inputClassName,
  showNearMe = true,
  compact = false,
}: LocationPickerProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState(value.label)
  const [results, setResults] = useState<ChatLocationPayload[]>([])
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const rootRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setQuery(value.label)
  }, [value.label])

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  const runSearch = useCallback(async (text: string) => {
    const q = text.trim()
    if (q.length < 2) {
      setResults([])
      setOpen(false)
      return
    }
    setSearching(true)
    try {
      const places = await searchPlaces(q)
      setResults(places)
      setOpen(places.length > 0)
      setActiveIndex(-1)
    } catch {
      setResults([])
      setOpen(false)
    } finally {
      setSearching(false)
    }
  }, [])

  const handleInputChange = (text: string) => {
    setQuery(text)
    onChange({ label: text, address: undefined, lat: null, lng: null })
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => void runSearch(text), 320)
  }

  const pickPlace = (place: ChatLocationPayload) => {
    const next = toPickerValue(place)
    setQuery(next.label)
    onChange(next)
    setOpen(false)
    setResults([])
  }

  const useNearMe = async () => {
    setLocating(true)
    try {
      const loc = await getCurrentLocation()
      pickPlace(loc)
    } finally {
      setLocating(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1))
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault()
      pickPlace(results[activeIndex])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={rootRef} className={cn('space-y-1.5 min-w-0', className)}>
      <div className="relative min-w-0">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500 pointer-events-none z-10" />
        <Input
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? t('location.searchPlaceholder')}
          className={cn('pl-9 pr-9 min-w-0', compact ? 'h-8 text-sm' : 'h-10', inputClassName)}
          autoComplete="off"
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-muted-foreground" />
        )}
      </div>

      {open && results.length > 0 && (
        <ul
          className={cn(
            'z-50 rounded-lg border border-border/60 bg-popover shadow-lg overflow-hidden',
            compact ? 'max-h-40' : 'max-h-52'
          )}
        >
          {results.map((place, i) => (
            <li key={`${place.lat}-${place.lng}-${i}`}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pickPlace(place)}
                className={cn(
                  'w-full text-left px-3 py-2 flex items-start gap-2 transition-colors',
                  i === activeIndex ? 'bg-secondary/80' : 'hover:bg-secondary/60'
                )}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-500" />
                <span className="min-w-0">
                  <span className="text-sm font-medium block truncate">{place.label}</span>
                  {place.address && place.address !== place.label ? (
                    <span className="text-[10px] text-muted-foreground line-clamp-2">{place.address}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {showNearMe && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn('gap-1.5 text-indigo-500 border-indigo-500/30', compact ? 'h-7 text-[11px]' : 'h-8 text-xs')}
          disabled={locating}
          onClick={() => void useNearMe()}
        >
          {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
          {t('location.nearMe')}
        </Button>
      )}
    </div>
  )
}
