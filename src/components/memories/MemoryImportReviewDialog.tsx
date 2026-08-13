'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Film, Loader2, Mic, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { ImportReviewItem } from '@/lib/memories/importReviewTypes'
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
    if (step >= items.length && items.length > 0) {
      setStep(items.length - 1)
    }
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
    if (current.preview) URL.revokeObjectURL(current.preview)
    const next = items.filter((_, i) => i !== step)
    onChange(next)
    if (next.length === 0) {
      onOpenChange(false)
      return
    }
    setStep((s) => Math.min(s, next.length - 1))
  }

  const isLast = step === items.length - 1

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-3xl max-h-[92dvh] overflow-hidden flex flex-col p-0 gap-0">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border/60 shrink-0">
          <DialogTitle className="text-base">{t('memories.importReviewTitle')}</DialogTitle>
          <p className="text-xs text-muted-foreground">{t('memories.importReviewDesc')}</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-[11px] font-normal">
              {t('memories.importReviewProgress', { current: step + 1, total: items.length })}
            </Badge>
            {!current.hasLocation && (
              <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30">
                {t('memories.missingLocation')}
              </Badge>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="rounded-xl border border-border/60 bg-secondary/30 overflow-hidden min-h-[200px] flex items-center justify-center">
              {current.mediaType === 'photo' && current.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current.preview} alt="" className="max-h-[min(40vh,320px)] w-full object-contain" />
              ) : current.mediaType === 'video' && current.preview ? (
                <video src={current.preview} controls playsInline className="max-h-[min(40vh,320px)] w-full" />
              ) : (
                <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                  {current.mediaType === 'video' ? <Film className="h-10 w-10" /> : <Mic className="h-10 w-10" />}
                  <p className="text-xs px-4 text-center truncate max-w-full">{current.file.name}</p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('memories.titleOptional')}</Label>
                <Input
                  value={current.title}
                  onChange={(e) => patchCurrent({ title: e.target.value })}
                  placeholder={t('memories.titlePlaceholder')}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('memories.captionOptional')}</Label>
                <Textarea
                  value={current.caption}
                  onChange={(e) => patchCurrent({ caption: e.target.value })}
                  placeholder={t('memories.captionPlaceholder')}
                  className="min-h-[72px] text-sm resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('memories.storyOptional')}</Label>
                <Textarea
                  value={current.story}
                  onChange={(e) => patchCurrent({ story: e.target.value })}
                  placeholder={t('memories.storyPlaceholder')}
                  className="min-h-[72px] text-sm resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('memories.locationPlaceholder')}</Label>
                <Input
                  value={current.locationName}
                  onChange={(e) => patchCurrent({ locationName: e.target.value })}
                  placeholder={t('memories.locationPlaceholder')}
                  className="h-9 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('memories.memoryDate')}</Label>
                  <Input
                    type="date"
                    value={current.memoryDate}
                    onChange={(e) => patchCurrent({ memoryDate: e.target.value })}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('memories.tagsLabel')}</Label>
                  <Input
                    value={current.tags}
                    onChange={(e) => patchCurrent({ tags: e.target.value })}
                    placeholder={t('memories.tagsPlaceholder')}
                    className="h-9 text-sm"
                  />
                </div>
              </div>
              {members.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('memories.tagPeople')}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <button
                        key={m.user_id}
                        type="button"
                        onClick={() => togglePerson(m.user_id)}
                        className={cn(
                          'px-2.5 py-1 rounded-full text-[11px] border transition-colors',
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
            <div className="flex gap-1 justify-center pt-1">
              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStep(i)}
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    i === step ? 'w-6 bg-indigo-500' : 'w-1.5 bg-border hover:bg-indigo-500/40'
                  )}
                  aria-label={t('memories.importReviewProgress', { current: i + 1, total: items.length })}
                />
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-2 px-5 py-4 border-t border-border/60 bg-background/80">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive mr-auto"
            disabled={submitting}
            onClick={removeCurrent}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            {t('memories.removeFromImport')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={step === 0 || submitting}
            onClick={() => setStep((s) => s - 1)}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {t('memories.importReviewBack')}
          </Button>
          {!isLast ? (
            <Button type="button" size="sm" className="teal-btn-primary" disabled={submitting} onClick={() => setStep((s) => s + 1)}>
              {t('memories.importReviewNext')}
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button type="button" size="sm" className="teal-btn-primary gap-2" disabled={submitting} onClick={onConfirm}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? t('memories.importing') : t('memories.importReviewConfirm', { n: items.length })}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
