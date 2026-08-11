'use client'

import Link from 'next/link'
import { type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
  secondaryLabel?: string
  secondaryHref?: string
  className?: string
  variant?: 'default' | 'compact'
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  secondaryLabel,
  secondaryHref,
  className,
  variant = 'default',
}: EmptyStateProps) {
  const isCompact = variant === 'compact'

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        isCompact ? 'py-8 px-4' : 'py-14 px-6',
        className
      )}
    >
      <div
        className={cn(
          'relative flex items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/10 to-violet-500/10 border border-indigo-500/10',
          isCompact ? 'h-14 w-14 mb-4' : 'h-16 w-16 mb-5'
        )}
      >
        <Icon className={cn('text-indigo-500 dark:text-indigo-400', isCompact ? 'h-6 w-6' : 'h-7 w-7')} />
        <div className="absolute inset-0 rounded-2xl animate-shimmer opacity-50" />
      </div>

      <h3 className={cn('font-semibold text-foreground', isCompact ? 'text-sm' : 'text-base')}>{title}</h3>
      <p className={cn('text-muted-foreground mt-1.5 max-w-xs leading-relaxed', isCompact ? 'text-xs' : 'text-sm')}>
        {description}
      </p>

      {(actionLabel || secondaryLabel) && (
        <div className="flex flex-col sm:flex-row items-center gap-2 mt-5">
          {actionLabel && (actionHref || onAction) && (
            actionHref ? (
              <Link href={actionHref}>
                <Button className="teal-btn-primary h-9 px-5 text-sm font-semibold rounded-lg">
                  {actionLabel}
                </Button>
              </Link>
            ) : (
              <Button onClick={onAction} className="teal-btn-primary h-9 px-5 text-sm font-semibold rounded-lg">
                {actionLabel}
              </Button>
            )
          )}
          {secondaryLabel && secondaryHref && (
            <Link href={secondaryHref}>
              <Button variant="ghost" className="h-9 px-4 text-sm text-muted-foreground hover:text-foreground">
                {secondaryLabel}
              </Button>
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
