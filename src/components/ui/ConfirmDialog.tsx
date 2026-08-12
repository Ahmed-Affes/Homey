'use client'

import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void | Promise<void>
  loading?: boolean
  variant?: 'destructive' | 'default'
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  loading,
  variant = 'destructive',
}: ConfirmDialogProps) {
  const { t } = useTranslation()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" showCloseButton={!loading}>
        <DialogHeader className="border-0 pb-0">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'h-11 w-11 rounded-xl flex items-center justify-center shrink-0',
                variant === 'destructive' ? 'bg-rose-500/10 text-rose-500' : 'bg-indigo-500/10 text-indigo-500'
              )}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 pt-0.5">
              <DialogTitle className="text-lg">{title}</DialogTitle>
              <DialogDescription className="mt-2 text-sm leading-relaxed">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogFooter className="border-0 bg-transparent -mx-6 -mb-6 mt-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-lg"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel ?? t('common.cancel')}
          </Button>
          <Button
            type="button"
            className={cn(
              'rounded-lg',
              variant === 'destructive' && 'bg-rose-600 hover:bg-rose-500 text-white'
            )}
            disabled={loading}
            onClick={() => void onConfirm()}
          >
            {loading ? t('common.saving') : confirmLabel ?? t('common.delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
