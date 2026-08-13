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
import { LocationMapPreview, hasLocationData } from '@/components/location/LocationMapPreview'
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
  const showMap = hasLocationData(current.locationName, current.latitude, current.longitude)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="rounded-2xl w-[min(calc(100vw-1rem),92rem)] max-w-none sm:max-w-[min(calc(100vw-1rem),92rem)] h-[min(94dvh,900px)] p-0 gap-0 flex flex-col overflow-hidden border-border/60"
      >
        <header className="shrink-0 flex items-center justify-between gap-4 px-5 sm:px-6 py-3.5 border-b border-border/60">
          <div className="flex items-baseline gap-3 min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-500 shrink-0">
              {t('memories.importReviewTitle')}
            </p>
            <h2 className="text-base sm:text-lg font-semibold text-foreground truncate">
              {t('memories.importReviewProgress', { current: step + 1, total: items.length })}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {missingLocation && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full">
                <MapPin className="h-3 w-3" />
                {t('memories.missingLocation')}
              </span>
            )}
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          {/* Preview + map (map lives here so form stays short) */}
          <div className="min-h-[220px] lg:min-h-0 flex flex-col bg-secondary/40 border-b lg:border-b-0 lg:border-r border-border/60">
            <div className="flex-1 min-h-0 relative">
              <div className="absolute inset-0 flex items-center justify-center p-5 sm:p-8 lg:p-10">
                {current.mediaType === 'photo' && current.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={current.preview}
                    alt=""
                    className="max-h-full max-w-full object-contain rounded-lg shadow-lg ring-1 ring-border/40"
                  />
                ) : current.mediaType === 'video' && current.preview ? (
                  <video
                    src={current.preview}
                    controls
                    playsInline
                    className="max-h-full max-w-full rounded-lg shadow-lg ring-1 ring-border/40"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <Film className="h-14 w-14 opacity-50" />
                    <p className="text-sm px-4 text-center truncate max-w-full">{fileLabel}</p>
                  </div>
                )}
              </div>
            </div>
            {showMap && (
              <div className="shrink-0 p-3 pt-0 lg:p-4 lg:pt-0 border-t lg:border-t-0 border-border/40">
                <LocationMapPreview
                  label={current.locationName}
                  lat={current.latitude}
                  lng={current.longitude}
                  height={100}
                  showHeader
                />
              </div>
            )}
          </div>

          {/* Form — scrollable fallback, all fields including tag people */}
          <div className="min-h-0 overflow-y-auto">
            <div className="p-5 sm:p-6 lg:p-7 space-y-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{t('memories.titleOptional')}</Label>
                <Input
                  value={current.title}
                  onChange={(e) => patchCurrent({ title: e.target.value })}
                  placeholder={t('memories.titlePlaceholder')}
                  className="h-10 w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('memories.captionOptional')}</Label>
                  <Textarea
                    value={current.caption}
                    onChange={(e) => patchCurrent({ caption: e.target.value })}
                    placeholder={t('memories.captionPlaceholder')}
                    className="min-h-[3.5rem] resize-none w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('memories.storyOptional')}</Label>
                  <Textarea
                    value={current.story}
                    onChange={(e) => patchCurrent({ story: e.target.value })}
                    placeholder={t('memories.storyPlaceholder')}
                    className="min-h-[3.5rem] resize-none w-full"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('memories.memoryDate')}</Label>
                  <Input
                    type="date"
                    value={current.memoryDate}
                    onChange={(e) => patchCurrent({ memoryDate: e.target.value })}
                    className="h-10 w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t('memories.tagsLabel')}</Label>
                  <Input
                    value={current.tags}
                    onChange={(e) => patchCurrent({ tags: e.target.value })}
                    placeholder={t('memories.tagsPlaceholder')}
                    className="h-10 w-full"
                  />
                </div>
              </div>

              {members.length > 0 && (
                <div className="space-y-2 pt-1 pb-1">
                  <Label className="text-xs font-medium">{t('memories.tagPeople')}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <button
                        key={m.user_id}
                        type="button"
                        onClick={() => togglePerson(m.user_id)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-xs border transition-colors',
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
          <div className="shrink-0 flex gap-2 px-5 sm:px-6 py-2 border-t border-border/60 bg-secondary/20 overflow-x-auto">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(i)}
                className={cn(
                  'h-11 w-11 shrink-0 rounded-lg overflow-hidden border-2 transition-all',
                  i === step ? 'border-indigo-500 ring-2 ring-indigo-500/25' : 'border-transparent opacity-60 hover:opacity-100'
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

        <footer className="shrink-0 flex items-center gap-3 px-5 sm:px-6 py-3.5 border-t border-border/60">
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
