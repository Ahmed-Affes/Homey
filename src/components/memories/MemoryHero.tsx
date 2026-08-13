'use client'

import { motion } from 'framer-motion'
import { Plus, Shuffle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { cn } from '@/lib/utils'

type AlbumStats = {
  total: number
  favorites: number
  photos: number
  videos: number
  yearSpan: number
  oldestYear: number | null
  newestYear: number | null
}

interface MemoryHeroProps {
  stats: AlbumStats | null
  highlights: MemoryWithUrl[]
  onImport: () => void
  onSurprise: () => void
  surpriseLoading?: boolean
}

export function MemoryHero({ stats, highlights, onImport, onSurprise, surpriseLoading }: MemoryHeroProps) {
  const { t } = useTranslation()
  const cover = highlights.filter((m) => m.media_type === 'photo').slice(0, 5)

  return (
    <section className="album-hero album-grain relative overflow-hidden rounded-3xl border border-amber-500/10">
      <div className="album-hero-glow pointer-events-none absolute inset-0" />
      <div className="relative z-10 p-6 md:p-10 flex flex-col md:flex-row gap-8 items-start md:items-center justify-between">
        <div className="space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/25 bg-amber-500/10 text-amber-200/90 text-[11px] font-medium tracking-wide uppercase">
            <Sparkles className="h-3 w-3" />
            {t('memories.badge')}
          </div>
          <div>
            <h1 className="album-display text-3xl md:text-5xl font-semibold tracking-tight text-foreground">
              {t('memories.title')}
            </h1>
            <p className="mt-2 text-sm md:text-base text-muted-foreground leading-relaxed max-w-md">
              {t('memories.heroTagline')}
            </p>
          </div>
          {stats && stats.total > 0 && (
            <div className="flex flex-wrap gap-2">
              <StatPill label={t('memories.statMoments', { n: stats.total })} />
              {stats.yearSpan > 0 && (
                <StatPill label={t('memories.statYears', { n: stats.yearSpan })} />
              )}
              {stats.favorites > 0 && (
                <StatPill label={t('memories.statStarred', { n: stats.favorites })} accent />
              )}
              {stats.oldestYear && stats.newestYear && stats.oldestYear !== stats.newestYear && (
                <StatPill label={`${stats.oldestYear} — ${stats.newestYear}`} />
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button className="album-btn-primary gap-2 h-10 px-5 rounded-xl" onClick={onImport}>
              <Plus className="h-4 w-4" /> {t('memories.addMemory')}
            </Button>
            <Button
              variant="outline"
              className="h-10 px-4 rounded-xl border-amber-500/20 bg-background/40 backdrop-blur-sm hover:bg-amber-500/10 hover:border-amber-500/30 gap-2"
              disabled={surpriseLoading || !stats?.total}
              onClick={onSurprise}
            >
              <Shuffle className={cn('h-4 w-4', surpriseLoading && 'animate-spin')} />
              {t('memories.surpriseMe')}
            </Button>
          </div>
        </div>

        {cover.length > 0 && (
          <div className="relative w-full md:w-[280px] h-[200px] md:h-[220px] shrink-0 mx-auto md:mx-0">
            {cover.map((m, i) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 16, rotate: 0 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  rotate: (i - 2) * 4,
                }}
                transition={{ delay: i * 0.06, duration: 0.5 }}
                className="album-float-card absolute"
                style={{
                  left: `${8 + i * 14}%`,
                  top: `${6 + (i % 2) * 8}%`,
                  zIndex: i,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.media_url} alt="" className="h-full w-full object-cover" />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function StatPill({ label, accent }: { label: string; accent?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex px-2.5 py-1 rounded-lg text-[11px] font-medium border backdrop-blur-sm',
        accent
          ? 'border-amber-500/30 bg-amber-500/15 text-amber-100/90'
          : 'border-border/50 bg-background/30 text-muted-foreground'
      )}
    >
      {label}
    </span>
  )
}
