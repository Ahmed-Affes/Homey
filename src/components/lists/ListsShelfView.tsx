'use client'

import Link from 'next/link'
import {
  ShoppingBag,
  Package,
  Layers,
  ChevronRight,
  Edit2,
  Copy,
  Trash2,
  Search,
  Radio,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  shopping: { icon: ShoppingBag, accent: 'bg-emerald-500', label: 'lists.typeShopping' },
  pantry: { icon: Package, accent: 'bg-sky-500', label: 'lists.typePantry' },
  custom: { icon: Layers, accent: 'bg-violet-500', label: 'lists.typeCustom' },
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

function ListRow({
  l,
  canManageList,
  onEdit,
  onDuplicate,
  onDelete,
  memberName,
  t,
}: {
  l: ListWithStats
  canManageList?: (list: ListWithStats) => boolean
  onEdit: (l: ListWithStats) => void
  onDuplicate: (l: ListWithStats) => void
  onDelete: (id: string) => void
  memberName?: (userId: string) => string | undefined
  t: (key: string, params?: Record<string, string | number>) => string
}) {
  const meta = TYPE_META[l.type as keyof typeof TYPE_META] ?? TYPE_META.custom
  const total = l.totalItems || 0
  const done = l.completedItems || 0
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  const Icon = meta.icon
  const isLive = !!l.active_shopper_id

  return (
    <div
      className={cn(
        'group relative flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-3 border-b border-border/40 last:border-b-0 transition-colors hover:bg-secondary/30',
        isLive && 'bg-amber-500/[0.04]'
      )}
    >
      <div className={cn('absolute left-0 top-2 bottom-2 w-0.5 rounded-full', isLive ? 'bg-amber-500 animate-pulse' : meta.accent, 'opacity-80')} />

      <Link href={`/lists/${l.id}`} className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center shrink-0 text-white', meta.accent)}>
          <Icon className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center gap-1 sm:gap-6">
          <div className="min-w-0">
            <p className="font-medium text-sm truncate">{l.title}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{t(meta.label)}</span>
              <span>·</span>
              <span>{new Date(l.created_at).toLocaleDateString()}</span>
              {isLive && memberName && (
                <>
                  <span>·</span>
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    {t('lists.shoppingNow', { name: memberName(l.active_shopper_id!) ?? 'Someone' })}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2 w-[140px] shrink-0">
            <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
              <div className={cn('h-full rounded-full transition-all', meta.accent)} style={{ width: `${percent}%` }} />
            </div>
            <span className="text-[10px] font-mono text-muted-foreground w-8 text-right">{percent}%</span>
          </div>

          <div className="text-[11px] text-muted-foreground sm:text-right shrink-0">
            <span className="font-mono font-medium text-foreground">{done}</span>
            <span className="opacity-60">/{total}</span>
            <span className="hidden sm:inline ml-1">{t('lists.itemsShort')}</span>
          </div>
        </div>
      </Link>

      <div className="flex items-center gap-0.5 shrink-0">
        {canManageList?.(l) && (
          <>
            <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => onEdit(l)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => onDuplicate(l)}>
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => onDelete(l.id)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
        <Link href={`/lists/${l.id}`} className="h-8 w-8 flex items-center justify-center text-muted-foreground hover:text-indigo-500 transition-colors">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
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
  const liveCount = filtered.filter((l) => l.active_shopper_id).length

  const NAV = [
    { id: 'all', label: t('common.all'), icon: Layers },
    { id: 'shopping', label: t('lists.filterShopping'), icon: ShoppingBag },
    { id: 'pantry', label: t('lists.filterPantry'), icon: Package },
    { id: 'custom', label: t('lists.filterCustom'), icon: Layers },
  ] as const

  const sorted = [...filtered].sort((a, b) => {
    const aLive = a.active_shopper_id ? 1 : 0
    const bLive = b.active_shopper_id ? 1 : 0
    if (aLive !== bLive) return bLive - aLive
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-sm">
        <div>
          <span className="text-2xl font-semibold font-mono leading-none">{filtered.length}</span>
          <span className="text-[11px] text-muted-foreground ml-2">{t('lists.statLists')}</span>
        </div>
        <div className="h-8 w-px bg-border/60 hidden sm:block" />
        <div>
          <span className="text-2xl font-semibold font-mono leading-none">{totalItems}</span>
          <span className="text-[11px] text-muted-foreground ml-2">{t('lists.statItems')}</span>
        </div>
        <div className="h-8 w-px bg-border/60 hidden sm:block" />
        <div>
          <span className="text-2xl font-semibold font-mono leading-none">
            {totalItems ? `${Math.round((doneItems / totalItems) * 100)}%` : '—'}
          </span>
          <span className="text-[11px] text-muted-foreground ml-2">{t('lists.statDone')}</span>
        </div>
        {liveCount > 0 && (
          <>
            <div className="h-8 w-px bg-border/60 hidden sm:block" />
            <div className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-[11px] font-medium">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              {t('lists.activeShoppers', { n: liveCount })}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col lg:flex-row items-start gap-4">
        <aside className="lg:w-48 xl:w-52 shrink-0 w-full lg:w-auto rounded-2xl border border-border/60 bg-card/40 p-3 self-start lg:sticky lg:top-[5.5rem] space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={t('lists.searchLists')}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-8 text-xs pl-8 rounded-lg bg-background/60 border-border/50"
            />
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 scrollbar-thin">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onFilterChange(id)}
                className={cn(
                  'inline-flex lg:flex items-center gap-2 shrink-0 lg:w-full px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left',
                  filterType === id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted-foreground hover:bg-background/80 hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1 min-w-0 w-full rounded-2xl border border-border/60 overflow-hidden bg-card/40">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm animate-pulse">{t('common.loading')}</div>
          ) : sorted.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground text-sm">{t('lists.noListsMatch')}</div>
          ) : (
            <div className="divide-y divide-border/40">
              {sorted.map((l) => (
                <ListRow
                  key={l.id}
                  l={l}
                  canManageList={canManageList}
                  onEdit={onEdit}
                  onDuplicate={onDuplicate}
                  onDelete={onDelete}
                  memberName={memberName}
                  t={t}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
