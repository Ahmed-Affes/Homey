'use client'

import { cn } from '@/lib/utils'

/** Subtle drifting gradient blobs — works in light & dark, low distraction. */
export function AmbientBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('fixed inset-0 pointer-events-none z-0 overflow-hidden', className)}
    >
      <div className="absolute inset-0 ambient-glow-bg opacity-70 dark:opacity-90" />
      <div className="ambient-blob ambient-blob-1" />
      <div className="ambient-blob ambient-blob-2" />
      <div className="ambient-blob ambient-blob-3" />
    </div>
  )
}
