'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ShoppingBag, CheckSquare, Layers, ArrowRight, Edit2, Copy, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'

export interface ListWithStats {
  id: string
  title: string
  type: string
  created_at: string
  created_by?: string | null
  totalItems?: number
  completedItems?: number
}

const SHELVES = [
  { id: 'shopping', label: 'Shopping & groceries', icon: ShoppingBag, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  { id: 'todo', label: 'To-do lists', icon: CheckSquare, color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
  { id: 'custom', label: 'Custom checklists', icon: Layers, color: 'text-violet-500', bg: 'bg-violet-500/10' },
] as const

function ProgressRing({ percent, size = 56 }: { percent: number; size?: number }) {
  const r = (size - 8) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (percent / 100) * circ
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="3" className="text-secondary" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#6366f1" strokeWidth="3" strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-500" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold font-mono">{percent}%</span>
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
}: ListsShelfViewProps) {
  const filtered = lists.filter((l) => {
    const q = searchQuery.toLowerCase()
    const matchQ = l.title.toLowerCase().includes(q)
    const matchT = filterType === 'all' || l.type === filterType
    return matchQ && matchT
  })

  const totalItems = lists.reduce((s, l) => s + (l.totalItems || 0), 0)
  const doneItems = lists.reduce((s, l) => s + (l.completedItems || 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search lists..." value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} className="pl-9 h-9 rounded-lg" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {['all', 'shopping', 'todo', 'custom'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onFilterChange(t)}
              className={cn(
                'px-3 py-1.5 text-[11px] font-medium rounded-lg capitalize transition-colors',
                filterType === t ? 'bg-indigo-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
              )}
            >
              {t === 'all' ? 'All' : t}
            </button>
          ))}
        </div>
      </div>

      <div className="studio-panel p-4 flex flex-wrap gap-6 items-center justify-between">
        <div>
          <p className="section-label">Household lists</p>
          <p className="text-2xl font-semibold font-mono">{lists.length} active</p>
        </div>
        <div className="flex gap-6 text-center">
          <div><p className="text-lg font-semibold font-mono">{totalItems}</p><p className="text-[10px] text-muted-foreground">Items</p></div>
          <div><p className="text-lg font-semibold font-mono text-emerald-500">{doneItems}</p><p className="text-[10px] text-muted-foreground">Checked</p></div>
          <div><p className="text-lg font-semibold font-mono text-indigo-500">{totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0}%</p><p className="text-[10px] text-muted-foreground">Done</p></div>
        </div>
      </div>

      {loading ? (
        <div className="studio-panel p-16 text-center text-muted-foreground animate-pulse">Loading shelves...</div>
      ) : filtered.length === 0 ? (
        <div className="studio-panel p-12 text-center text-muted-foreground text-sm">No lists match your search.</div>
      ) : (
        <div className="space-y-8">
          {SHELVES.filter((s) => filterType === 'all' || filterType === s.id).map((shelf) => {
            const shelfLists = filtered.filter((l) => l.type === shelf.id)
            if (shelfLists.length === 0 && filterType !== 'all') return null
            if (shelfLists.length === 0) return null

            return (
              <section key={shelf.id} className="space-y-3">
                <div className="flex items-center gap-2.5 px-1">
                  <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center', shelf.bg)}>
                    <shelf.icon className={cn('h-4 w-4', shelf.color)} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">{shelf.label}</h3>
                    <p className="text-[10px] text-muted-foreground">{shelfLists.length} list{shelfLists.length !== 1 ? 's' : ''}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {shelfLists.map((l, idx) => {
                    const total = l.totalItems || 0
                    const done = l.completedItems || 0
                    const percent = total > 0 ? Math.round((done / total) * 100) : 0

                    return (
                      <motion.div
                        key={l.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        className="studio-panel p-4 flex gap-4 group hover:shadow-md transition-shadow"
                      >
                        <ProgressRing percent={percent} />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="font-medium text-sm truncate">{l.title}</h4>
                              <p className="text-[10px] text-muted-foreground">{done}/{total} items · {new Date(l.created_at).toLocaleDateString()}</p>
                            </div>
                            {canManageList?.(l) && (
                              <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(l)}><Edit2 className="h-3.5 w-3.5" /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDuplicate(l)}><Copy className="h-3.5 w-3.5" /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => onDelete(l.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                              </div>
                            )}
                          </div>
                          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all" style={{ width: `${percent}%` }} />
                          </div>
                          <Link href={`/lists/${l.id}`}>
                            <Button size="sm" className="w-full h-8 text-xs teal-btn-primary rounded-lg gap-1">
                              Open list <ArrowRight className="h-3 w-3" />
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
