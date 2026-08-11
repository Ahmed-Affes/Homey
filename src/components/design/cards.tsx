'use client'

import { type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ScaleOnHover } from './motion'

interface StatCardProps {
  label: string
  value: React.ReactNode
  hint?: string
  icon?: LucideIcon
  accent?: boolean
  loading?: boolean
  className?: string
}

export function StatCard({ label, value, hint, icon: Icon, accent, loading, className }: StatCardProps) {
  return (
    <ScaleOnHover scale={1.01}>
      <div
        className={cn(
          'studio-panel p-5 space-y-2 h-full',
          accent && 'bg-gradient-to-br from-indigo-500/8 via-violet-500/5 to-transparent border-indigo-500/20',
          className
        )}
      >
        <div className="flex items-center justify-between">
          <span className="section-label">{label}</span>
          {Icon && (
            <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
              <Icon className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            </div>
          )}
        </div>
        {loading ? (
          <div className="h-8 w-20 rounded-md bg-muted animate-pulse" />
        ) : (
          <div className={cn('text-2xl sm:text-3xl font-semibold tracking-tight font-mono', accent && 'text-indigo-600 dark:text-indigo-400')}>
            {value}
          </div>
        )}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </ScaleOnHover>
  )
}

interface PageHeaderProps {
  title: string
  description?: string
  badge?: string
  actions?: React.ReactNode
  className?: string
}

export function PageHeader({ title, description, badge, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-end justify-between gap-4 min-w-0', className)}>
      <div className="space-y-1">
        {badge && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium teal-badge mb-2">
            {badge}
          </span>
        )}
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="text-sm text-muted-foreground max-w-lg">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  )
}

interface SectionCardProps {
  title: string
  description?: string
  icon?: LucideIcon
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export function SectionCard({ title, description, icon: Icon, action, children, className }: SectionCardProps) {
  return (
    <div className={cn('studio-panel p-5 sm:p-6 space-y-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {Icon && (
            <div className="h-9 w-9 rounded-xl bg-indigo-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <Icon className="h-4.5 w-4.5 text-indigo-500 dark:text-indigo-400" />
            </div>
          )}
          <div>
            <h3 className="font-semibold text-foreground">{title}</h3>
            {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}
