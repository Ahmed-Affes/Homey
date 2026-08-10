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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  ListTodo,
  Plus,
  ShoppingBag,
  Sparkles,
  ArrowRight,
  Search,
  Trash2,
  ListFilter,
} from 'lucide-react'
import { List } from '@/types/database'

export default function ListsPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile } = useHouseholdStore()

  const [lists, setLists] = useState<List[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('all')
  const [submitting, setSubmitting] = useState(false)

  // Form State
  const [title, setTitle] = useState('')
  const [type, setType] = useState<'shopping' | 'todo' | 'custom'>('shopping')

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

    fetchLists()
  }, [currentHousehold])

  async function fetchLists() {
    try {
      const { data, error } = await supabase
        .from('lists')
        .select('*')
        .eq('household_id', currentHousehold!.id)
        .order('created_at', { ascending: false })

      if (data) setLists(data)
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
      {/* Top Banner Linear Card */}
      <div className="linear-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className="teal-badge text-[10px] uppercase font-bold">
                Shared Checklists
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Household Lists</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Shared grocery, shopping, and to-do lists updated live</p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger>
              <div className="teal-btn-primary px-5 py-3 text-white font-extrabold rounded-xl flex items-center gap-2 text-sm cursor-pointer">
                <Plus className="h-5 w-5" /> Create New List
              </div>
            </DialogTrigger>
            <DialogContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-2xl p-6 shadow-2xl">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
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
                  className="w-full h-12 teal-btn-primary text-white font-bold rounded-xl shadow-lg mt-2"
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
            placeholder="Search lists..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl focus:border-teal-500 text-xs sm:text-sm font-medium"
          />
        </div>

        <Tabs value={filterType} onValueChange={setFilterType} className="w-full sm:w-auto">
          <TabsList className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 rounded-xl flex items-center gap-2 w-full sm:w-auto text-xs font-bold h-auto">
            <TabsTrigger value="all" className="rounded-lg px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">All Lists</TabsTrigger>
            <TabsTrigger value="shopping" className="rounded-lg px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">Shopping</TabsTrigger>
            <TabsTrigger value="custom" className="rounded-lg px-4 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">Custom</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Lists Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-500 font-medium">Loading lists...</div>
      ) : filteredLists.length === 0 ? (
        <div className="linear-card p-12 text-center text-slate-500 space-y-3">
          <ShoppingBag className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">No lists found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto font-medium">
            There are no household lists created yet. Click &quot;Create New List&quot; above to start one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredLists.map((l) => (
            <Card key={l.id} className="linear-card linear-card-hover p-6 border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge className="teal-badge text-[10px] uppercase font-bold px-2.5 py-0.5">
                    {l.type}
                  </Badge>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteList(l.id)}
                    className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <h3 className="font-extrabold text-xl text-slate-900 dark:text-white">{l.title}</h3>
              </div>

              <Link href={`/lists/${l.id}`}>
                <Button className="w-full teal-btn-primary h-10 text-xs font-bold gap-2">
                  Open Checklist <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
