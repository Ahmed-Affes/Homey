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
        // Fetch items count stats for each list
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
      // 1. Create duplicate list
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

      // 2. Fetch original items and copy them over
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

  return (
    <div className="space-y-6">
      {/* Top Banner Studio Panel */}
      <div className="studio-panel ambient-glow-bg p-6 sm:p-8 space-y-4 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="teal-badge text-[10px] uppercase tracking-wider px-3 py-0.5 font-extrabold flex items-center gap-1">
                <Sparkles className="h-3 w-3 animate-pulse" /> Live Shared Checklists
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Household Lists</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Shared grocery, shopping, and custom checklists synced in real time</p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger>
              <div className="teal-btn-primary px-5 py-3 text-white font-extrabold rounded-2xl flex items-center gap-2 text-sm cursor-pointer shadow-lg hover:scale-[1.02] transition-transform">
                <Plus className="h-5 w-5" /> Create New List
              </div>
            </DialogTrigger>
            <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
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
                  className="w-full h-12 teal-btn-primary text-white font-bold rounded-2xl shadow-lg mt-2"
                >
                  {submitting ? 'Creating List...' : 'Create Household List'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search lists by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl focus:border-teal-500 text-xs sm:text-sm font-medium shadow-sm"
          />
        </div>

        <Tabs value={filterType} onValueChange={setFilterType} className="w-full sm:w-auto">
          <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl flex items-center gap-1.5 w-full sm:w-auto text-xs font-bold h-auto shadow-sm">
            <TabsTrigger value="all" className="rounded-xl px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">All Lists</TabsTrigger>
            <TabsTrigger value="shopping" className="rounded-xl px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">Shopping</TabsTrigger>
            <TabsTrigger value="todo" className="rounded-xl px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">To-Do</TabsTrigger>
            <TabsTrigger value="custom" className="rounded-xl px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">Custom</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Edit List Modal */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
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
              className="w-full h-12 teal-btn-primary text-white font-bold rounded-2xl shadow-lg mt-2"
            >
              {submitting ? 'Saving Changes...' : 'Save List Changes'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Lists Grid */}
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredLists.map((l) => {
            const total = l.totalItems || 0
            const done = l.completedItems || 0
            const percent = total > 0 ? Math.round((done / total) * 100) : 0

            return (
              <Card key={l.id} className="studio-panel studio-panel-hover p-6 flex flex-col justify-between space-y-5 border-slate-200/80 dark:border-slate-800/80">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge className="teal-badge text-[10px] uppercase font-extrabold px-3 py-0.5">
                      {l.type}
                    </Badge>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEdit(l)}
                        className="h-8 w-8 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                        title="Edit List"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDuplicateList(l)}
                        className="h-8 w-8 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                        title="Duplicate List"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteList(l.id)}
                        className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                        title="Delete List"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-extrabold text-xl text-slate-900 dark:text-white leading-tight">{l.title}</h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">
                      Created {new Date(l.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      <span>{done} of {total} completed</span>
                      <span className="text-teal-600 dark:text-teal-400 font-mono">{percent}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <Link href={`/lists/${l.id}`}>
                  <Button className="w-full teal-btn-primary h-11 text-xs font-extrabold gap-2 rounded-2xl shadow-md">
                    Open Checklist <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
