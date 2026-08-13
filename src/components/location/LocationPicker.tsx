'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, MapPin, Navigation } from 'lucide-react'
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
  const [searchedEmpty, setSearchedEmpty] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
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
      setSearchedEmpty(false)
      return
    }
    setSearching(true)
    try {
      const places = await searchPlaces(q)
      setResults(places)
      setSearchedEmpty(places.length === 0)
      setOpen(true)
      setActiveIndex(-1)
    } catch {
      setResults([])
      setSearchedEmpty(true)
      setOpen(true)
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
    setSearchedEmpty(false)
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
    if (!open) return
    if (results.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => (i + 1) % results.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1))
      } else if (e.key === 'Enter' && activeIndex >= 0) {
        e.preventDefault()
        pickPlace(results[activeIndex])
      }
    }
    if (e.key === 'Escape') setOpen(false)
  }

  const showDropdown = open && (results.length > 0 || searchedEmpty)

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <div
        className={cn(
          'flex items-center gap-1 min-w-0 rounded-lg border border-border/60 bg-background/80',
          'shadow-sm transition-[border-color,box-shadow]',
          'focus-within:border-indigo-500/40 focus-within:ring-2 focus-within:ring-indigo-500/15',
          compact ? 'h-8' : 'h-10'
        )}
      >
        <MapPin className={cn('shrink-0 text-indigo-500', compact ? 'h-3.5 w-3.5 ml-2.5' : 'h-4 w-4 ml-3')} />

        <input
          ref={inputRef}
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (results.length > 0 || searchedEmpty) setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? t('location.searchPlaceholder')}
          className={cn(
            'flex-1 min-w-0 bg-transparent border-0 outline-none text-foreground placeholder:text-muted-foreground',
            compact ? 'text-sm py-1 pr-1' : 'text-sm py-2 pr-1',
            inputClassName
          )}
          autoComplete="off"
          spellCheck={false}
        />

        <div className={cn('flex items-center shrink-0', compact ? 'pr-1 gap-0.5' : 'pr-1.5 gap-1')}>
          {searching && (
            <Loader2 className={cn('animate-spin text-muted-foreground', compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
          )}
          {showNearMe && (
            <button
              type="button"
              title={t('location.nearMe')}
              aria-label={t('location.nearMe')}
              disabled={locating}
              onClick={() => void useNearMe()}
              className={cn(
                'inline-flex items-center justify-center rounded-md text-indigo-500',
                'hover:bg-indigo-500/10 active:bg-indigo-500/15 transition-colors',
                'disabled:opacity-50 disabled:pointer-events-none',
                compact ? 'h-6 w-6' : 'h-7 w-7'
              )}
            >
              {locating ? (
                <Loader2 className={cn('animate-spin', compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
              ) : (
                <Navigation className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
              )}
            </button>
          )}
        </div>
      </div>

      {showDropdown && (
        <ul
          className={cn(
            'absolute left-0 right-0 top-[calc(100%+4px)] z-[100]',
            'rounded-xl border border-border/60 bg-popover/95 backdrop-blur-md',
            'shadow-xl shadow-black/20 overflow-hidden',
            compact ? 'max-h-44' : 'max-h-56'
          )}
        >
          {results.length > 0 ? (
            results.map((place, i) => (
              <li key={`${place.lat}-${place.lng}-${i}`}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickPlace(place)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors border-b border-border/30 last:border-b-0',
                    i === activeIndex ? 'bg-indigo-500/10' : 'hover:bg-secondary/70'
                  )}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-500/10">
                    <MapPin className="h-3 w-3 text-rose-500" />
                  </span>
                  <span className="min-w-0 py-0.5">
                    <span className="text-sm font-medium block truncate leading-tight">{place.label}</span>
                    {place.address && place.address !== place.label ? (
                      <span className="text-[11px] text-muted-foreground line-clamp-2 leading-snug mt-0.5">
                        {place.address}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-3 text-[11px] text-muted-foreground text-center">
              {t('location.noResults')}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
