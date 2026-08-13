'use client'

import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'

export function AppRatingPanel() {
  const { t } = useTranslation()
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedRating, setSavedRating] = useState<number | null>(null)

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/feedback/rating')
        const json = await res.json()
        if (res.ok) {
          setRating(json.rating ?? 0)
          setSavedRating(json.rating ?? null)
          setComment(json.comment ?? '')
        }
      } catch {
        /* ignore */
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const handleSubmit = async () => {
    if (rating < 1) {
      toast.error(t('settings.rateSelectStars'))
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/feedback/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save')
      setSavedRating(rating)
      toast.success(t('settings.rateThanks'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('settings.rateFailed'))
    } finally {
      setSaving(false)
    }
  }

  const display = hover || rating

  return (
    <div className="rounded-xl border border-border/60 bg-secondary/20 p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{t('settings.rateHomey')}</h3>
        <p className="text-[11px] text-muted-foreground mt-0.5">{t('settings.rateHomeyDesc')}</p>
      </div>

      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            disabled={loading || saving}
            aria-label={t('settings.rateStar', { count: value })}
            className="p-0.5 rounded transition-transform hover:scale-110 disabled:opacity-50"
            onMouseEnter={() => setHover(value)}
            onMouseLeave={() => setHover(0)}
            onClick={() => setRating(value)}
          >
            <Star
              className={cn(
                'h-7 w-7 transition-colors',
                value <= display
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-muted-foreground/40'
              )}
            />
          </button>
        ))}
        {savedRating ? (
          <span className="text-[11px] text-muted-foreground ml-2">{t('settings.rateSaved', { count: savedRating })}</span>
        ) : null}
      </div>

      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t('settings.rateCommentPlaceholder')}
        rows={2}
        className="text-sm resize-none min-h-[4.5rem]"
        disabled={loading || saving}
      />

      <Button
        type="button"
        size="sm"
        className="teal-btn-primary"
        disabled={loading || saving || rating < 1}
        onClick={() => void handleSubmit()}
      >
        {saving ? t('common.saving') : savedRating ? t('settings.rateUpdate') : t('settings.rateSubmit')}
      </Button>
    </div>
  )
}
