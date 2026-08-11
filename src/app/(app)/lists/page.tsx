'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  ListTodo,
  Plus,
  ShoppingBag,
  Sparkles,
  ArrowRight,
  Search,
  Trash2,
  Edit2,
  Copy,
  CheckCircle2,
  Clock,
  CheckSquare,
  ChevronRight,
  TrendingUp,
  Layers,
} from 'lucide-react'
import { List } from '@/types/database'

interface ListWithStats extends List {
  totalItems?: number
  completedItems?: number
}

export default function ListsPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile } = useHouseholdStore()

  const [lists, setLists] = useState<ListWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editingList, setEditingList] = useState<ListWithStats | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('all')
  const [showAll, setShowAll] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Form State
  const [title, setTitle] = useState('')
  const [type, setType] = useState<'shopping' | 'todo' | 'custom'>('shopping')

  // Edit Form State
  const [editTitle, setEditTitle] = useState('')
  const [editType, setEditType] = useState<'shopping' | 'todo' | 'custom'>('shopping')

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

    fetchLists()
  }, [currentHousehold])

  async function fetchLists() {
    try {
      const { data: listsData, error } = await supabase
        .from('lists')
        .select('*')
        .eq('household_id', currentHousehold!.id)
        .order('created_at', { ascending: false })

      if (listsData) {
        const listIds = listsData.map((l) => l.id)
        if (listIds.length > 0) {
          const { data: itemsData } = await supabase
            .from('list_items')
            .select('list_id, is_checked')
            .in('list_id', listIds)

          const statsMap: Record<string, { total: number; completed: number }> = {}
          if (itemsData) {
            itemsData.forEach((item) => {
              if (!statsMap[item.list_id]) {
                statsMap[item.list_id] = { total: 0, completed: 0 }
              }
              statsMap[item.list_id].total += 1
              if (item.is_checked) statsMap[item.list_id].completed += 1
            })
          }

          const enriched = listsData.map((l) => ({
            ...l,
            totalItems: statsMap[l.id]?.total || 0,
            completedItems: statsMap[l.id]?.completed || 0,
          }))

          setLists(enriched)
        } else {
          setLists(listsData)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !currentHousehold || !userProfile) return
    setSubmitting(true)

    try {
      const { data: newList, error } = await supabase
        .from('lists')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          type,
          created_by: userProfile.user_id,
        })
        .select()
        .single()

      if (error) throw error

      toast.success(`List "${newList.title}" created!`)
      setTitle('')
      setType('shopping')
      setIsCreateOpen(false)
      fetchLists()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create list')
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenEdit = (l: ListWithStats) => {
    setEditingList(l)
    setEditTitle(l.title)
    setEditType(l.type as any)
    setIsEditOpen(true)
  }

  const handleUpdateList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingList || !editTitle.trim()) return
    setSubmitting(true)

    try {
      const { error } = await supabase
        .from('lists')
        .update({
          title: editTitle.trim(),
          type: editType,
        })
        .eq('id', editingList.id)

      if (error) throw error

      toast.success('List updated successfully!')
      setIsEditOpen(false)
      fetchLists()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update list')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDuplicateList = async (l: ListWithStats) => {
    if (!currentHousehold || !userProfile) return
    try {
      const { data: newList, error: listErr } = await supabase
        .from('lists')
        .insert({
          household_id: currentHousehold.id,
          title: `${l.title} (Copy)`,
          type: l.type,
          created_by: userProfile.user_id,
        })
        .select()
        .single()

      if (listErr || !newList) throw listErr

      const { data: items } = await supabase
        .from('list_items')
        .select('*')
        .eq('list_id', l.id)

      if (items && items.length > 0) {
        const newItems = items.map((i) => ({
          list_id: newList.id,
          title: i.title,
          quantity: i.quantity,
          category: i.category,
          is_checked: false,
          assigned_to: i.assigned_to,
        }))
        await supabase.from('list_items').insert(newItems)
      }

      toast.success(`Duplicated list as "${newList.title}"`)
      fetchLists()
    } catch (err: any) {
      toast.error(err.message || 'Failed to duplicate list')
    }
  }

  const handleDeleteList = async (listId: string) => {
    try {
      const { error } = await supabase.from('lists').delete().eq('id', listId)
      if (error) throw error
      setLists((prev) => prev.filter((l) => l.id !== listId))
      toast.success('List deleted')
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete list')
    }
  }

  const filteredLists = lists.filter((l) => {
    const matchesSearch = l.title.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = filterType === 'all' || l.type === filterType
    return matchesSearch && matchesType
  })

  // Max 4 rows view cap
  const displayedLists = showAll ? filteredLists : filteredLists.slice(0, 4)

  // Summary Metrics
  const totalListsCount = lists.length
  const totalAllItems = lists.reduce((acc, l) => acc + (l.totalItems || 0), 0)
  const totalDoneItems = lists.reduce((acc, l) => acc + (l.completedItems || 0), 0)
  const overallPercent = totalAllItems > 0 ? Math.round((totalDoneItems / totalAllItems) * 100) : 0

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Studio Header Banner (Vibrant Light Mode & Dark Mode with pure Teal accents) */}
      <div className="studio-panel ambient-glow-bg p-6 md:p-8 border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-white shadow-xl rounded-3xl relative overflow-hidden bg-white/80 dark:bg-slate-900/80">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-500 dark:text-indigo-400 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400">
                LIVE HOUSEHOLD CHECKLISTS
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">Household Lists</h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm font-medium">
              Real-time synchronized grocery, packing, and custom checklists
            </p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger>
              <div className="teal-btn-primary px-6 py-3 text-white font-black text-xs md:text-sm cursor-pointer rounded-2xl flex items-center gap-2 shadow-xl hover:scale-[1.02] transition-transform">
                <Plus className="h-5 w-5" /> Create New List
              </div>
            </DialogTrigger>
            <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
                    <ListTodo className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">Create Household List</DialogTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Groceries, shopping items, or packing lists</p>
                  </div>
                </div>
              </DialogHeader>

              <form onSubmit={handleCreateList} className="space-y-4 pt-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">List Title</Label>
                  <Input
                    required
                    placeholder="e.g. Weekly Groceries / Camping Supplies"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">List Type</Label>
                  <Select value={type} onValueChange={(val) => setType(val as any)}>
                    <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium">
                      <SelectValue placeholder="List Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shopping">Shopping / Groceries</SelectItem>
                      <SelectItem value="todo">To-Do List</SelectItem>
                      <SelectItem value="custom">Custom Checklist</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-lg mt-2"
                >
                  {submitting ? 'Creating List...' : 'Create Household List'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* 4 Metric Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-transparent border border-indigo-500/30 text-slate-900 dark:text-white shadow-md space-y-1">
          <span className="text-[11px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-wider block">ACTIVE LISTS</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{totalListsCount}</div>
          <span className="text-[10px] text-indigo-600 dark:text-indigo-300 font-medium block">Total active checklists</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">TOTAL ITEMS</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{totalAllItems}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Across all lists</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">CHECKED OFF</span>
          <div className="text-3xl font-black text-emerald-500 font-mono">{totalDoneItems}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Items completed</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">COMPLETION RATE</span>
          <div className="text-3xl font-black text-indigo-500 dark:text-indigo-400 font-mono">{overallPercent}%</div>
          <span className="text-[10px] text-slate-400 font-medium block">Overall progress</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search lists..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl focus:border-indigo-500 text-xs sm:text-sm font-medium shadow-sm"
          />
        </div>

        <Tabs value={filterType} onValueChange={setFilterType} className="w-full sm:w-auto">
          <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl flex items-center gap-1.5 w-full sm:w-auto text-xs font-bold h-auto shadow-sm">
            <TabsTrigger value="all" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">All Lists</TabsTrigger>
            <TabsTrigger value="shopping" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">Shopping</TabsTrigger>
            <TabsTrigger value="todo" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">To-Do</TabsTrigger>
            <TabsTrigger value="custom" className="rounded-xl px-4 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-extrabold">Custom</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Edit List Modal */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
                <Edit2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">Edit Household List</DialogTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Update title or list type</p>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleUpdateList} className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">List Title</Label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">List Type</Label>
              <Select value={editType} onValueChange={(val) => setEditType(val as any)}>
                <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium">
                  <SelectValue placeholder="List Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="shopping">Shopping / Groceries</SelectItem>
                  <SelectItem value="todo">To-Do List</SelectItem>
                  <SelectItem value="custom">Custom Checklist</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-lg mt-2"
            >
              {submitting ? 'Saving Changes...' : 'Save List Changes'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Lists Grid (Max 4 Shown Default) */}
      {loading ? (
        <div className="text-center py-16 text-slate-500 font-medium">Loading lists...</div>
      ) : filteredLists.length === 0 ? (
        <div className="studio-panel p-12 text-center text-slate-500 space-y-3">
          <ShoppingBag className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">No lists found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto font-medium">
            There are no household lists matching your search or filters. Click &quot;Create New List&quot; above to start one.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {displayedLists.map((l) => {
              const total = l.totalItems || 0
              const done = l.completedItems || 0
              const percent = total > 0 ? Math.round((done / total) * 100) : 0

              return (
                <Card key={l.id} className="studio-panel studio-panel-hover p-5 flex flex-col justify-between space-y-4 border-slate-200/80 dark:border-slate-800/80">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge className="teal-badge text-[10px] uppercase font-black px-2.5 py-0.5">
                        {l.type}
                      </Badge>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(l)}
                          className="h-7 w-7 text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                          title="Edit List"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDuplicateList(l)}
                          className="h-7 w-7 text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                          title="Duplicate List"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteList(l.id)}
                          className="h-7 w-7 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                          title="Delete List"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-extrabold text-lg text-slate-900 dark:text-white leading-tight">{l.title}</h3>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium block">
                        Created {new Date(l.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Visual Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between text-[10px] font-bold text-slate-600 dark:text-slate-400">
                        <span>{done} of {total} completed</span>
                        <span className="text-indigo-500 dark:text-indigo-400 font-mono">{percent}%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <Link href={`/lists/${l.id}`}>
                    <Button className="w-full teal-btn-primary h-10 text-xs font-black gap-2 rounded-2xl shadow-md">
                      Open Checklist <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </Card>
              )
            })}
          </div>

          {/* View All Toggle Button */}
          {filteredLists.length > 4 && (
            <div className="text-center pt-2">
              <Button
                onClick={() => setShowAll((prev) => !prev)}
                variant="outline"
                className="border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 hover:text-slate-900 font-bold rounded-2xl px-6 py-2 text-xs"
              >
                {showAll ? 'Show Less (Max 4)' : `View All Lists (${filteredLists.length})`}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
