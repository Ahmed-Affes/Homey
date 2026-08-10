'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { ListTodo, Plus, ShoppingBag, ArrowRight } from 'lucide-react'
import { List, ListType } from '@/types/database'

export default function ListsPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile } = useHouseholdStore()

  const [lists, setLists] = useState<List[]>([])
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<ListType>('shopping')

  useEffect(() => {
    if (!currentHousehold) return

    async function loadLists() {
      try {
        const { data } = await supabase
          .from('lists')
          .select('*, items:list_items(id, is_checked)')
          .eq('household_id', currentHousehold!.id)
          .order('created_at', { ascending: false })

        if (data) setLists(data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadLists()
  }, [currentHousehold])

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !currentHousehold || !userProfile) return

    try {
      const { data, error } = await supabase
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

      toast.success('List created!')
      setIsCreateOpen(false)
      setTitle('')

      setLists((prev) => [data, ...prev])
    } catch (err: any) {
      toast.error(err.message || 'Failed to create list')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <ListTodo className="h-6 w-6 text-pink-400" /> Shared Lists
          </h1>
          <p className="text-xs text-slate-400">Grocery shopping lists & custom household checklists</p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger>
            <div className="bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-semibold rounded-xl gap-2 shadow-lg shadow-pink-600/30 px-4 py-2 flex items-center cursor-pointer text-sm">
              <Plus className="h-4 w-4" /> Create List
            </div>
          </DialogTrigger>
          <DialogContent className="bg-slate-900 border-slate-800 text-white max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle>Create Household List</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateList} className="space-y-4 py-2">
              <div className="space-y-1">
                <Label className="text-xs text-slate-300">List Title</Label>
                <Input
                  required
                  placeholder="Weekly Groceries / Camping Trip Prep"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-300">List Category</Label>
                <Select value={type} onValueChange={(val) => val && setType(val as ListType)}>
                  <SelectTrigger className="bg-slate-950 border-slate-800 text-white rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-800 text-white">
                    <SelectItem value="shopping">Grocery / Shopping</SelectItem>
                    <SelectItem value="custom">Custom Checklist</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="w-full bg-pink-600 hover:bg-pink-500 text-white font-bold rounded-xl">
                Create List
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Lists Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {lists.length === 0 ? (
          <Card className="col-span-full p-12 text-center bg-slate-900/60 border-slate-800 text-slate-400 rounded-2xl">
            <ShoppingBag className="h-10 w-10 mx-auto mb-2 text-slate-600" />
            <p className="text-sm font-medium">No lists created yet.</p>
          </Card>
        ) : (
          lists.map((l) => {
            const totalItems = l.items?.length || 0
            const checkedItems = l.items?.filter((i) => i.is_checked).length || 0
            return (
              <Link key={l.id} href={`/lists/${l.id}`}>
                <Card className="p-5 bg-slate-900/90 border-slate-800 hover:border-pink-500/50 transition-all rounded-2xl cursor-pointer group flex flex-col justify-between h-44 shadow-lg">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="text-[10px] capitalize border-pink-500/30 text-pink-300">
                        {l.type}
                      </Badge>
                      <span className="text-xs text-slate-400 font-mono">
                        {checkedItems}/{totalItems} Done
                      </span>
                    </div>
                    <h3 className="font-bold text-lg text-white group-hover:text-pink-300 transition-colors">
                      {l.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-800/80 text-xs font-semibold text-pink-400 group-hover:translate-x-1 transition-transform">
                    <span>Open List</span>
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </Card>
              </Link>
            )
          })
        )}
      </div>
    </div>
  )
}
