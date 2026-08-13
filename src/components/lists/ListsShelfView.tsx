'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ShoppingBag, Package, Layers, ArrowUpRight, Edit2, Copy, Trash2, Search, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/components/providers/I18nProvider'

export interface ListWithStats {
  id: string
  title: string
  type: string
  created_at: string
  created_by?: string | null
  active_shopper_id?: string | null
  totalItems?: number
  completedItems?: number
}

const TYPE_META = {
  shopping: {
    icon: ShoppingBag,
    gradient: 'from-emerald-500/20 via-emerald-500/5 to-transparent',
    border: 'border-emerald-500/25',
    iconColor: 'text-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    section: 'lists.sectionShopping',
  },
  pantry: {
    icon: Package,
    gradient: 'from-sky-500/20 via-sky-500/5 to-transparent',
    border: 'border-sky-500/25',
    iconColor: 'text-sky-500',
    badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    section: 'lists.sectionPantry',
  },
  custom: {
    icon: Layers,
    gradient: 'from-violet-500/20 via-violet-500/5 to-transparent',
    border: 'border-violet-500/25',
    iconColor: 'text-violet-500',
    badge: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    section: 'lists.sectionCustom',
  },
} as const

interface ListsShelfViewProps {
  lists: ListWithStats[]
  searchQuery: string
  onSearchChange: (q: string) => void
  filterType: string
  onFilterChange: (t: string) => void
  onEdit: (l: ListWithStats) => void
  onDuplicate: (l: ListWithStats) => void
  onDelete: (id: string) => void
  canManageList?: (list: ListWithStats) => boolean
  loading?: boolean
  memberName?: (userId: string) => string | undefined
}

function ListCard({
  l,
  idx,
  canManageList,
  onEdit,
  onDuplicate,
  onDelete,
  memberName,
  t,
  featured = false,
}: {
  l: ListWithStats
  idx: number
  canManageList?: (list: ListWithStats) => boolean
  onEdit: (l: ListWithStats) => void
  onDuplicate: (l: ListWithStats) => void
  onDelete: (id: string) => void
  memberName?: (userId: string) => string | undefined
  t: (key: string, params?: Record<string, string | number>) => string
  featured?: boolean
}) {
  const meta = TYPE_META[l.type as keyof typeof TYPE_META] ?? TYPE_META.custom
  const total = l.totalItems || 0
  const done = l.completedItems || 0
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  const typeLabel =
    l.type === 'shopping' ? t('lists.typeShopping') : l.type === 'pantry' ? t('lists.typePantry') : t('lists.typeCustom')
  const Icon = meta.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.03 }}
      className={cn(
        'group relative overflow-hidden rounded-2xl border bg-gradient-to-br p-4 transition-all hover:shadow-lg hover:shadow-indigo-500/5',
        meta.border,
        meta.gradient,
        featured && 'sm:col-span-2 ring-1 ring-amber-500/20'
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className={cn('h-10 w-10 rounded-xl flex items-center justify-center bg-background/60 border border-border/40', meta.iconColor)}>
          <Icon className="h-5 w-5" />
        </div>
        {canManageList?.(l) && (
          <div className="flex gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(l)}><Edit2 className="h-3 w-3" /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDuplicate(l)}><Copy className="h-3 w-3" /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => onDelete(l.id)}><Trash2 className="h-3 w-3" /></Button>
          </div>
        )}
      </div>

      <Link href={`/lists/${l.id}`} className="block space-y-2">
        <div>
          <h3 className={cn('font-semibold leading-snug truncate pr-2', featured ? 'text-lg' : 'text-base')}>{l.title}</h3>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <Badge className={cn('text-[9px] font-semibold border-0', meta.badge)}>{typeLabel}</Badge>
            <span className="text-[10px] text-muted-foreground">{done}/{total} {t('lists.itemsShort')}</span>
          </div>
        </div>

        {l.active_shopper_id && memberName && (
          <p className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
            🛒 {t('lists.shoppingNow', { name: memberName(l.active_shopper_id) ?? 'Someone' })}
          </p>
        )}

        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>{t('lists.progressShort')}</span>
            <span className="font-mono font-semibold">{percent}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-secondary/80 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-muted-foreground">{new Date(l.created_at).toLocaleDateString()}</span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-500 group-hover:gap-1 transition-all">
            {t('lists.openList')} <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Link>
    </motion.div>
  )
}

export function ListsShelfView({
  lists,
  searchQuery,
  onSearchChange,
  filterType,
  onFilterChange,
  onEdit,
  onDuplicate,
  onDelete,
  canManageList,
  loading,
  memberName,
}: ListsShelfViewProps) {
  const { t } = useTranslation()

  const filtered = lists.filter((l) => {
    const q = searchQuery.toLowerCase()
    return l.title.toLowerCase().includes(q) && (filterType === 'all' || l.type === filterType)
  })

  const totalItems = filtered.reduce((n, l) => n + (l.totalItems || 0), 0)
  const doneItems = filtered.reduce((n, l) => n + (l.completedItems || 0), 0)
  const activeShoppers = filtered.filter((l) => l.active_shopper_id)
  const liveLists = filtered.filter((l) => l.active_shopper_id)
  const grouped = filterType === 'all'
    ? (['shopping', 'pantry', 'custom'] as const)
        .map((type) => ({ type, items: filtered.filter((l) => l.type === type) }))
        .filter((g) => g.items.length > 0)
    : [{ type: filterType, items: filtered }]

  const FILTER_KEYS = [
    { id: 'all', label: t('common.all') },
    { id: 'shopping', label: t('lists.filterShopping') },
    { id: 'pantry', label: t('lists.filterPantry') },
    { id: 'custom', label: t('lists.filterCustom') },
  ]

  return (
    <div className="space-y-4">
      <div className="studio-panel p-4 bg-gradient-to-br from-emerald-500/5 via-transparent to-indigo-500/5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: t('lists.statLists'), value: filtered.length },
            { label: t('lists.statItems'), value: totalItems },
            { label: t('lists.statDone'), value: totalItems ? `${Math.round((doneItems / totalItems) * 100)}%` : '—' },
            { label: t('lists.statLive'), value: liveLists.length },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-border/50 bg-background/60 px-3 py-2.5">
              <p className="text-xl font-semibold font-mono leading-none">{s.value}</p>
              <p className="text-[10px] text-muted-foreground mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="studio-panel p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('lists.searchLists')}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 h-9 rounded-xl bg-secondary/30 border-border/60"
            />
          </div>
          <div className="flex gap-1 p-0.5 rounded-lg bg-secondary/40 border border-border/50 overflow-x-auto">
            {FILTER_KEYS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onFilterChange(f.id)}
                className={cn(
                  'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap',
                  filterType === f.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeShoppers.length > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          {t('lists.activeShoppers', { n: activeShoppers.length })}
        </div>
      )}

      {loading ? (
        <div className="studio-panel rounded-2xl p-16 text-center text-muted-foreground animate-pulse">{t('common.loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="studio-panel rounded-2xl border border-dashed p-12 text-center text-muted-foreground text-sm">{t('lists.noListsMatch')}</div>
      ) : (
        <div className="space-y-6">
          {liveLists.length > 0 && filterType === 'all' && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground px-1">{t('lists.sectionLive')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {liveLists.map((l, idx) => (
                  <ListCard
                    key={l.id}
                    l={l}
                    idx={idx}
                    featured
                    canManageList={canManageList}
                    onEdit={onEdit}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                    memberName={memberName}
                    t={t}
                  />
                ))}
              </div>
            </section>
          )}

          {grouped.map(({ type, items }) => {
            const sectionKey = TYPE_META[type as keyof typeof TYPE_META]?.section ?? TYPE_META.custom.section
            const displayItems = filterType === 'all' ? items.filter((l) => !l.active_shopper_id) : items
            if (displayItems.length === 0) return null
            return (
              <section key={type} className="space-y-3">
                {filterType === 'all' && (
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground px-1">{t(sectionKey)}</h2>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {displayItems.map((l, idx) => (
                    <ListCard
                      key={l.id}
                      l={l}
                      idx={idx}
                      canManageList={canManageList}
                      onEdit={onEdit}
                      onDuplicate={onDuplicate}
                      onDelete={onDelete}
                      memberName={memberName}
                      t={t}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
