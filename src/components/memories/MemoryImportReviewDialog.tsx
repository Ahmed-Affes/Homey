'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Film, Loader2, MapPin, Trash2, X } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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

  useEffect(() => {
    if (open) setStep(0)
  }, [open])

  useEffect(() => {
    if (step >= items.length && items.length > 0) setStep(items.length - 1)
  }, [items.length, step])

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
  const missingLocation = !current.hasLocation && !current.locationName

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="rounded-2xl max-w-[min(100vw-1rem,72rem)] w-full h-[min(94dvh,880px)] p-0 gap-0 flex flex-col overflow-hidden border-border/60"
      >
        <header className="shrink-0 flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-border/60 bg-background/80">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-500">
              {t('memories.importReviewTitle')}
            </p>
            <h2 className="text-lg font-semibold text-foreground mt-0.5">
              {t('memories.importReviewProgress', { current: step + 1, total: items.length })}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {missingLocation && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full">
                <MapPin className="h-3 w-3" />
                {t('memories.missingLocation')}
              </span>
            )}
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="relative min-h-[240px] lg:min-h-0 bg-gradient-to-br from-secondary/60 via-background to-indigo-500/5 flex items-center justify-center p-4 sm:p-6 lg:p-8 border-b lg:border-b-0 lg:border-r border-border/60">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.08),transparent_65%)] pointer-events-none" />
            {current.mediaType === 'photo' && current.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.preview}
                alt=""
                className="relative max-h-[min(52dvh,520px)] lg:max-h-full max-w-full w-auto object-contain rounded-xl shadow-2xl shadow-black/30 ring-1 ring-white/10"
              />
            ) : current.mediaType === 'video' && current.preview ? (
              <video
                src={current.preview}
                controls
                playsInline
                className="relative max-h-[min(52dvh,520px)] lg:max-h-full max-w-full rounded-xl shadow-2xl ring-1 ring-white/10"
              />
            ) : (
              <div className="relative flex flex-col items-center gap-3 text-muted-foreground">
                <Film className="h-14 w-14 opacity-50" />
                <p className="text-sm px-4 text-center truncate max-w-full">{fileLabel}</p>
              </div>
            )}
          </div>

          <div className="min-h-0 flex flex-col overflow-y-auto">
            <div className="p-5 sm:p-6 space-y-4 flex-1">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{t('memories.titleOptional')}</Label>
                <Input
                  value={current.title}
                  onChange={(e) => patchCurrent({ title: e.target.value })}
                  placeholder={t('memories.titlePlaceholder')}
                  className="h-10"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{t('memories.captionOptional')}</Label>
                <Textarea
                  value={current.caption}
                  onChange={(e) => patchCurrent({ caption: e.target.value })}
                  placeholder={t('memories.captionPlaceholder')}
                  className="min-h-[72px] resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{t('memories.storyOptional')}</Label>
                <Textarea
                  value={current.story}
                  onChange={(e) => patchCurrent({ story: e.target.value })}
                  placeholder={t('memories.storyPlaceholder')}
                  className="min-h-[80px] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_10.5rem] gap-3 sm:items-end">
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-xs font-medium">{t('memories.locationLabel')}</Label>
                  <LocationPicker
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
                        hasLocation: (loc.lat != null && loc.lng != null) || current.hasLocation,
                      })
                    }
                    placeholder={t('memories.locationPlaceholder')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('memories.memoryDate')}</Label>
                  <Input
                    type="date"
                    value={current.memoryDate}
                    onChange={(e) => patchCurrent({ memoryDate: e.target.value })}
                    className="h-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{t('memories.tagsLabel')}</Label>
                <Input
                  value={current.tags}
                  onChange={(e) => patchCurrent({ tags: e.target.value })}
                  placeholder={t('memories.tagsPlaceholder')}
                  className="h-10"
                />
              </div>

              {members.length > 0 && (
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-medium">{t('memories.tagPeople')}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <button
                        key={m.user_id}
                        type="button"
                        onClick={() => togglePerson(m.user_id)}
                        className={cn(
                          'px-3 py-1 rounded-full text-xs border transition-colors',
                          current.taggedUserIds.includes(m.user_id)
                            ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                            : 'border-border/60 text-muted-foreground hover:text-foreground hover:border-border'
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
        </div>

        {items.length > 1 && (
          <div className="shrink-0 flex gap-2 px-5 sm:px-6 py-2.5 border-t border-border/60 bg-secondary/20 overflow-x-auto">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(i)}
                className={cn(
                  'h-12 w-12 shrink-0 rounded-lg overflow-hidden border-2 transition-all',
                  i === step ? 'border-indigo-500 ring-2 ring-indigo-500/25 scale-105' : 'border-transparent opacity-60 hover:opacity-100'
                )}
              >
                {item.preview && item.mediaType === 'photo' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.preview} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full bg-secondary flex items-center justify-center text-[10px] text-muted-foreground font-mono">
                    {i + 1}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}

        <footer className="shrink-0 flex items-center gap-3 px-5 sm:px-6 py-4 border-t border-border/60 bg-background">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive h-10 mr-auto"
            disabled={submitting}
            onClick={removeCurrent}
          >
            <Trash2 className="h-4 w-4 mr-1.5" />
            {t('memories.removeFromImport')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10"
            disabled={step === 0 || submitting}
            onClick={() => setStep((s) => s - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {!isLast ? (
            <Button
              type="button"
              className="h-10 px-5 teal-btn-primary gap-1.5"
              disabled={submitting}
              onClick={() => setStep((s) => s + 1)}
            >
              {t('memories.importReviewNext')}
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              className="h-10 px-6 teal-btn-primary gap-2 min-w-[9rem]"
              disabled={submitting}
              onClick={onConfirm}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? t('memories.importing') : t('memories.importReviewConfirm', { n: items.length })}
            </Button>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  )
}
