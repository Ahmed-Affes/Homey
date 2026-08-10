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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { ListTodo, Plus, ShoppingBag, Sparkles, Trash2, ArrowRight } from 'lucide-react'
import { List } from '@/types/database'

export default function ListsPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile } = useHouseholdStore()

  const [lists, setLists] = useState<List[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Form State
  const [title, setTitle] = useState('')
  const [type, setType] = useState<'shopping' | 'custom'>('shopping')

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

      toast.success(`Created list "${newList.title}"!`)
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
      setLists((prev) => prev.filter((l) => l.id !== listId))
      await supabase.from('lists').delete().eq('id', listId)
      toast.success('List deleted')
    } catch (err) {
      toast.error('Failed to delete list')
    }
  }

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="clay-card-pink p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-pink-300 animate-pulse" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-pink-300">Shared Checklists</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">Household Lists</h1>
          <p className="text-slate-300 text-sm font-medium">Shared grocery, shopping, and to-do lists updated live</p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger>
            <div className="clay-btn-primary bg-gradient-to-r from-pink-500 to-purple-600 px-5 py-3 text-white font-extrabold rounded-2xl flex items-center gap-2 shadow-xl shadow-pink-600/30 text-sm cursor-pointer">
              <Plus className="h-5 w-5" /> Create New List
            </div>
          </DialogTrigger>
          <DialogContent className="clay-card bg-slate-900/95 border-slate-800 text-slate-100 max-w-md rounded-3xl p-6 shadow-2xl backdrop-blur-2xl">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-pink-500/20 text-pink-300 flex items-center justify-center clay-badge">
                  <ListTodo className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-extrabold text-white">Create Household List</DialogTitle>
                  <p className="text-xs text-slate-400 font-medium">Add a shopping list or custom checklist</p>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleCreateList} className="space-y-4 pt-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">List Name</Label>
                <Input
                  required
                  placeholder="e.g. Weekly Groceries, Target Wishlist"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-pink-500 font-medium text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">List Category</Label>
                <Select value={type} onValueChange={(val) => setType(val as any)}>
                  <SelectTrigger className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 font-medium">
                    <SelectValue placeholder="List Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="shopping">Grocery & Shopping List</SelectItem>
                    <SelectItem value="custom">Custom Checklist</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full h-12 clay-btn-primary bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold rounded-2xl shadow-xl shadow-pink-600/30 mt-2"
              >
                {submitting ? 'Creating...' : 'Create List'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Lists Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-400 font-medium">Loading lists...</div>
      ) : lists.length === 0 ? (
        <div className="clay-card p-12 text-center text-slate-400 space-y-3">
          <ShoppingBag className="h-12 w-12 mx-auto text-slate-600" />
          <h3 className="font-extrabold text-lg text-white">No lists created yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
            Create a shared grocery or custom list so your family can check off items together in real-time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {lists.map((l) => (
            <Card key={l.id} className="clay-card p-6 border-slate-800 hover:border-pink-500/50 transition-all space-y-4 flex flex-col justify-between group">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="h-10 w-10 rounded-2xl bg-pink-500/20 text-pink-300 flex items-center justify-center clay-pill">
                    {l.type === 'shopping' ? <ShoppingBag className="h-5 w-5" /> : <ListTodo className="h-5 w-5" />}
                  </div>
                  <Badge className="clay-badge text-[10px] uppercase bg-slate-900 text-pink-300 border-pink-500/30 font-bold px-2.5 py-1">
                    {l.type}
                  </Badge>
                </div>

                <h3 className="font-extrabold text-xl text-white group-hover:text-pink-300 transition-colors">{l.title}</h3>
              </div>

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteList(l.id)}
                  className="h-8 w-8 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-xl"
                  title="Delete list"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>

                <Link href={`/lists/${l.id}`}>
                  <Button size="sm" className="clay-btn-primary bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold rounded-xl text-xs gap-1.5 px-4">
                    Open List <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
