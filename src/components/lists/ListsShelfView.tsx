'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ShoppingBag, Package, Layers, ArrowRight, Edit2, Copy, Trash2, Search } from 'lucide-react'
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

const SHELF_META = {
  shopping: { icon: ShoppingBag, color: 'text-emerald-500', bg: 'bg-emerald-500/10', labelKey: 'lists.shelfShopping' },
  pantry: { icon: Package, color: 'text-sky-500', bg: 'bg-sky-500/10', labelKey: 'lists.shelfPantry' },
  custom: { icon: Layers, color: 'text-violet-500', bg: 'bg-violet-500/10', labelKey: 'lists.shelfCustom' },
} as const

function ProgressRing({ percent, size = 48 }: { percent: number; size?: number }) {
  const r = (size - 6) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (percent / 100) * circ
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-secondary" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[9px] font-semibold font-mono">{percent}%</span>
    </div>
  )
}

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
    const matchQ = l.title.toLowerCase().includes(q)
    const matchT = filterType === 'all' || l.type === filterType
    return matchQ && matchT
  })

  const FILTER_KEYS = [
    { id: 'all', label: t('common.all') },
    { id: 'shopping', label: t('lists.filterShopping') },
    { id: 'pantry', label: t('lists.filterPantry') },
    { id: 'custom', label: t('lists.filterCustom') },
  ]

  const shelves = (['shopping', 'pantry', 'custom'] as const).filter(
    (id) => filterType === 'all' || filterType === id
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder={t('lists.searchLists')} value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} className="pl-9 h-9 rounded-lg" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {FILTER_KEYS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={cn(
                'px-3 py-1.5 text-[11px] font-medium rounded-lg transition-colors',
                filterType === f.id ? 'bg-indigo-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="studio-panel p-12 text-center text-muted-foreground animate-pulse">{t('common.loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="studio-panel p-10 text-center text-muted-foreground text-sm">{t('lists.noListsMatch')}</div>
      ) : (
        <div className="space-y-6">
          {shelves.map((shelfId) => {
            const meta = SHELF_META[shelfId]
            const shelfLists = filtered.filter((l) => l.type === shelfId)
            if (shelfLists.length === 0) return null

            return (
              <section key={shelfId} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <div className={cn('h-7 w-7 rounded-lg flex items-center justify-center', meta.bg)}>
                    <meta.icon className={cn('h-3.5 w-3.5', meta.color)} />
                  </div>
                  <h3 className="text-sm font-semibold">{t(meta.labelKey)}</h3>
                  <span className="text-[10px] text-muted-foreground">({shelfLists.length})</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {shelfLists.map((l, idx) => {
                    const total = l.totalItems || 0
                    const done = l.completedItems || 0
                    const percent = total > 0 ? Math.round((done / total) * 100) : 0

                    return (
                      <motion.div
                        key={l.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        className="studio-panel p-3 flex gap-3 group"
                      >
                        <ProgressRing percent={percent} />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-1">
                            <h4 className="font-medium text-sm truncate">{l.title}</h4>
                            {canManageList?.(l) && (
                              <div className="flex gap-0.5 shrink-0 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onEdit(l)}><Edit2 className="h-3 w-3" /></Button>
                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onDuplicate(l)}><Copy className="h-3 w-3" /></Button>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => onDelete(l.id)}><Trash2 className="h-3 w-3" /></Button>
                              </div>
                            )}
                          </div>
                          {l.active_shopper_id && memberName && (
                            <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 truncate">
                              🛒 {t('lists.shoppingNow', { name: memberName(l.active_shopper_id) ?? 'Someone' })}
                            </p>
                          )}
                          <p className="text-[10px] text-muted-foreground">{done}/{total} · {new Date(l.created_at).toLocaleDateString()}</p>
                          <Link href={`/lists/${l.id}`}>
                            <Button size="sm" className="w-full h-7 text-[10px] teal-btn-primary rounded-md gap-1">
                              {t('lists.openList')} <ArrowRight className="h-3 w-3" />
                            </Button>
                          </Link>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
