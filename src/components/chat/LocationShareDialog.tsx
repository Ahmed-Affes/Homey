'use client'

import { useState } from 'react'
import { Loader2, MapPin, Navigation, Search } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslation } from '@/components/providers/I18nProvider'
import { getCurrentLocation, searchPlaces, type ChatLocationPayload } from '@/lib/chat/location'
import { toast } from 'sonner'

interface LocationShareDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onShare: (location: ChatLocationPayload) => void
}

export function LocationShareDialog({ open, onOpenChange, onShare }: LocationShareDialogProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ChatLocationPayload[]>([])
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)

  const handleSearch = async () => {
    if (query.trim().length < 2) return
    setSearching(true)
    try {
      const places = await searchPlaces(query)
      setResults(places)
      if (!places.length) toast.info(t('chat.noPlacesFound'))
    } catch {
      toast.error(t('chat.placeSearchFailed'))
    } finally {
      setSearching(false)
    }
  }

  const shareCurrent = async () => {
    setLocating(true)
    try {
      const loc = await getCurrentLocation()
      onShare(loc)
      onOpenChange(false)
      setQuery('')
      setResults([])
    } catch {
      toast.error(t('chat.locationDenied'))
    } finally {
      setLocating(false)
    }
  }

  const pickPlace = (place: ChatLocationPayload) => {
    onShare(place)
    onOpenChange(false)
    setQuery('')
    setResults([])
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md">
        <DialogHeader>
          <DialogTitle>{t('chat.shareLocation')}</DialogTitle>
        </DialogHeader>

        <Button
          type="button"
          variant="outline"
          className="w-full justify-start gap-2 h-11"
          disabled={locating}
          onClick={() => void shareCurrent()}
        >
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4 text-indigo-500" />}
          {t('chat.shareMyLocation')}
        </Button>

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{t('chat.searchPlaceHint')}</p>
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('chat.searchPlacePlaceholder')}
              onKeyDown={(e) => e.key === 'Enter' && void handleSearch()}
            />
            <Button type="button" variant="secondary" disabled={searching} onClick={() => void handleSearch()}>
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {results.length > 0 && (
          <ul className="max-h-48 overflow-y-auto space-y-1 border border-border/60 rounded-lg p-1">
            {results.map((place, i) => (
              <li key={`${place.lat}-${place.lng}-${i}`}>
                <button
                  type="button"
                  onClick={() => pickPlace(place)}
                  className="w-full text-left p-2.5 rounded-md hover:bg-secondary/70 flex items-start gap-2"
                >
                  <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
                  <span className="min-w-0">
                    <span className="text-sm font-medium block truncate">{place.label}</span>
                    {place.address ? (
                      <span className="text-[10px] text-muted-foreground line-clamp-2">{place.address}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
