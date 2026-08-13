'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Film, Loader2, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { ImportReviewItem } from '@/lib/memories/importReviewTypes'
import { LocationPicker } from '@/components/location/LocationPicker'
import { cn } from '@/lib/utils'

interface MemoryImportReviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: ImportReviewItem[]
  onChange: (items: ImportReviewItem[]) => void
  onConfirm: () => void
  submitting?: boolean
  members: { user_id: string; full_name: string | null }[]
}

export function MemoryImportReviewDialog({
  open,
  onOpenChange,
  items,
  onChange,
  onConfirm,
  submitting = false,
  members,
}: MemoryImportReviewDialogProps) {
  const { t } = useTranslation()
  const [step, setStep] = useState(0)
  const [showStory, setShowStory] = useState(false)

  useEffect(() => {
    if (open) {
      setStep(0)
      setShowStory(false)
    }
  }, [open])

  useEffect(() => {
    if (step >= items.length && items.length > 0) {
      setStep(items.length - 1)
    }
  }, [items.length, step])

  useEffect(() => {
    setShowStory(false)
  }, [step])

  const current = items[step]
  if (!open || !current) return null

  const patchCurrent = (patch: Partial<ImportReviewItem>) => {
    onChange(items.map((item, i) => (i === step ? { ...item, ...patch } : item)))
  }

  const togglePerson = (userId: string) => {
    const next = current.taggedUserIds.includes(userId)
      ? current.taggedUserIds.filter((id) => id !== userId)
      : [...current.taggedUserIds, userId]
    patchCurrent({ taggedUserIds: next })
  }

  const removeCurrent = () => {
    if (current.preview?.startsWith('blob:')) URL.revokeObjectURL(current.preview)
    const next = items.filter((_, i) => i !== step)
    onChange(next)
    if (next.length === 0) {
      onOpenChange(false)
      return
    }
    setStep((s) => Math.min(s, next.length - 1))
  }

  const isLast = step === items.length - 1
  const fileLabel = current.file?.name ?? current.googleSource?.fileName ?? ''

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-5xl w-[min(100vw-2rem,56rem)] h-[min(88dvh,720px)] p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="shrink-0 px-5 py-3 border-b border-border/60 flex-row items-center justify-between space-y-0">
          <div>
            <DialogTitle className="text-sm font-semibold">{t('memories.importReviewTitle')}</DialogTitle>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {t('memories.importReviewProgress', { current: step + 1, total: items.length })}
            </p>
          </div>
          {!current.hasLocation && !current.locationName && (
            <span className="text-[10px] text-amber-600 dark:text-amber-400 shrink-0">
              {t('memories.missingLocation')}
            </span>
          )}
        </DialogHeader>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2">
          <div className="relative min-h-0 bg-secondary/40 flex items-center justify-center p-3 md:p-4 border-b md:border-b-0 md:border-r border-border/60">
            {current.mediaType === 'photo' && current.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.preview}
                alt=""
                className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
              />
            ) : current.mediaType === 'video' && current.preview ? (
              <video
                src={current.preview}
                controls
                playsInline
                className="max-h-full max-w-full rounded-lg"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Film className="h-12 w-12 opacity-60" />
                <p className="text-xs px-4 text-center truncate max-w-full">{fileLabel}</p>
              </div>
            )}
          </div>

          <div className="min-h-0 flex flex-col p-4 gap-2.5 overflow-hidden">
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">{t('memories.titleOptional')}</Label>
              <Input
                value={current.title}
                onChange={(e) => patchCurrent({ title: e.target.value })}
                placeholder={t('memories.titlePlaceholder')}
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">{t('memories.captionOptional')}</Label>
              <Input
                value={current.caption}
                onChange={(e) => patchCurrent({ caption: e.target.value })}
                placeholder={t('memories.captionPlaceholder')}
                className="h-8 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_9.5rem] gap-2 sm:items-end">
              <div className="space-y-1 min-w-0">
                <Label className="text-[11px] text-muted-foreground">{t('memories.locationLabel')}</Label>
                <LocationPicker
                  compact
                  value={{
                    label: current.locationName,
                    lat: current.latitude,
                    lng: current.longitude,
                  }}
                  onChange={(loc) =>
                    patchCurrent({
                      locationName: loc.label,
                      latitude: loc.lat ?? null,
                      longitude: loc.lng ?? null,
                      hasLocation:
                        (loc.lat != null && loc.lng != null) ||
                        current.hasLocation,
                    })
                  }
                  placeholder={t('memories.locationPlaceholder')}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">{t('memories.memoryDate')}</Label>
                <Input
                  type="date"
                  value={current.memoryDate}
                  onChange={(e) => patchCurrent({ memoryDate: e.target.value })}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">{t('memories.tagsLabel')}</Label>
              <Input
                value={current.tags}
                onChange={(e) => patchCurrent({ tags: e.target.value })}
                placeholder={t('memories.tagsPlaceholder')}
                className="h-8 text-sm"
              />
            </div>
            {!showStory ? (
              <button
                type="button"
                onClick={() => setShowStory(true)}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 text-left hover:underline"
              >
                + {t('memories.storyOptional')}
              </button>
            ) : (
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">{t('memories.storyOptional')}</Label>
                <Input
                  value={current.story}
                  onChange={(e) => patchCurrent({ story: e.target.value })}
                  placeholder={t('memories.storyPlaceholder')}
                  className="h-8 text-sm"
                />
              </div>
            )}
            {members.length > 0 && (
              <div className="space-y-1 min-h-0 flex-1 flex flex-col">
                <Label className="text-[11px] text-muted-foreground shrink-0">{t('memories.tagPeople')}</Label>
                <div className="flex flex-wrap gap-1 overflow-y-auto max-h-[72px] content-start">
                  {members.map((m) => (
                    <button
                      key={m.user_id}
                      type="button"
                      onClick={() => togglePerson(m.user_id)}
                      className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] border transition-colors shrink-0',
                        current.taggedUserIds.includes(m.user_id)
                          ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                          : 'border-border/60 text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {m.full_name || m.user_id.slice(0, 6)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {items.length > 1 && (
          <div className="shrink-0 flex gap-1.5 px-4 py-2 border-t border-border/60 overflow-x-auto">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(i)}
                className={cn(
                  'h-10 w-10 shrink-0 rounded-md overflow-hidden border-2 transition-all',
                  i === step ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'border-transparent opacity-70 hover:opacity-100'
                )}
              >
                {item.preview && item.mediaType === 'photo' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.preview} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full bg-secondary flex items-center justify-center text-[9px] text-muted-foreground">
                    {i + 1}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="shrink-0 flex items-center gap-2 px-4 py-3 border-t border-border/60 bg-background">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive h-8 text-xs mr-auto"
            disabled={submitting}
            onClick={removeCurrent}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            {t('memories.removeFromImport')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8"
            disabled={step === 0 || submitting}
            onClick={() => setStep((s) => s - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {!isLast ? (
            <Button
              type="button"
              size="sm"
              className="h-8 teal-btn-primary"
              disabled={submitting}
              onClick={() => setStep((s) => s + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              className="h-8 teal-btn-primary gap-1.5 min-w-[7rem]"
              disabled={submitting}
              onClick={onConfirm}
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {submitting ? t('memories.importing') : t('memories.importReviewConfirm', { n: items.length })}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
