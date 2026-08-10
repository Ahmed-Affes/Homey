'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Plus,
  Trash2,
  ListTodo,
  CheckCircle2,
  ShoppingBag,
  Sparkles,
  Search,
} from 'lucide-react'
import { List, ListItem } from '@/types/database'

export default function ListDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const supabase = createClient()
  const { userProfile } = useHouseholdStore()

  const [list, setList] = useState<List | null>(null)
  const [items, setItems] = useState<ListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')

  // New Item State
  const [itemTitle, setItemTitle] = useState('')
  const [quantity, setQuantity] = useState('')
  const [category, setCategory] = useState('Pantry')
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    fetchListAndItems()
  }, [id])

  async function fetchListAndItems() {
    try {
      const { data: listData, error: listErr } = await supabase
        .from('lists')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (listErr) {
        console.error('List fetch error:', listErr)
      }

      if (listData) {
        setList(listData)
        const { data: itemData } = await supabase
          .from('list_items')
          .select('*')
          .eq('list_id', id)
          .order('created_at', { ascending: false })

        if (itemData) setItems(itemData)
      }
    } catch (err) {
      console.error('Error in fetchListAndItems:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!itemTitle.trim()) return
    setAdding(true)

    try {
      const { data: newItem, error } = await supabase
        .from('list_items')
        .insert({
          list_id: id,
          title: itemTitle.trim(),
          quantity: quantity.trim() || '1',
          category,
          is_checked: false,
          assigned_to: userProfile?.user_id || null,
        })
        .select()
        .single()

      if (error) throw error

      if (newItem) {
        setItems([newItem, ...items])
        setItemTitle('')
        setQuantity('')
        toast.success(`Added "${newItem.title}"!`)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to add item')
    } finally {
      setAdding(false)
    }
  }

  const handleToggleItem = async (itemId: string, currentChecked: boolean) => {
    try {
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, is_checked: !currentChecked } : i))
      )

      const { error } = await supabase
        .from('list_items')
        .update({ is_checked: !currentChecked })
        .eq('id', itemId)

      if (error) {
        toast.error('Failed to update status')
        fetchListAndItems()
      }
    } catch (err: any) {
      toast.error('Failed to update item')
      fetchListAndItems()
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    try {
      const { error } = await supabase.from('list_items').delete().eq('id', itemId)
      if (error) {
        toast.error('Failed to delete: ' + error.message)
        fetchListAndItems()
        return
      }

      setItems((prev) => prev.filter((i) => i.id !== itemId))
      toast.success('Item removed')
    } catch (err: any) {
      toast.error('Failed to delete item')
    }
  }

  const handleClearCompleted = async () => {
    try {
      const completedIds = items.filter((i) => i.is_checked).map((i) => i.id)
      if (completedIds.length === 0) return

      const { error } = await supabase.from('list_items').delete().in('id', completedIds)
      if (error) {
        toast.error('Failed to clear items: ' + error.message)
        fetchListAndItems()
        return
      }

      setItems((prev) => prev.filter((i) => !i.is_checked))
      toast.success('Cleared completed items')
    } catch (err) {
      toast.error('Failed to clear items')
    }
  }

  const completedCount = items.filter((i) => i.is_checked).length
  const progressPercent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()))

    if (!matchesSearch) return false

    if (filterStatus === 'unchecked') return !item.is_checked
    if (filterStatus === 'done') return item.is_checked
    return true
  })

  if (loading) {
    return <div className="text-center py-12 text-slate-400 font-medium">Loading list...</div>
  }

  if (!list) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-4">
        <ShoppingBag className="h-12 w-12 mx-auto text-slate-600" />
        <h2 className="text-xl font-extrabold text-white">List Not Found</h2>
        <p className="text-xs text-slate-400">This list does not exist or you do not have permission to view it.</p>
        <Link href="/lists">
          <Button className="clay-btn-primary text-white font-bold rounded-xl text-xs px-4">
            Return to Lists
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Banner Clay Card - Matching Tasks style */}
      <div className="clay-card-pink p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/lists">
              <Button size="icon" variant="ghost" className="h-10 w-10 text-slate-200 hover:bg-slate-800/60 rounded-xl">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <Badge className="clay-badge bg-pink-950 text-pink-300 border-pink-500/40 text-[10px] uppercase font-bold">
                  {list?.type || 'Shopping'} List
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{list?.title || 'Shared List'}</h1>
            </div>
          </div>

          {completedCount > 0 && (
            <Button
              onClick={handleClearCompleted}
              variant="outline"
              size="sm"
              className="border-slate-700 bg-slate-900/80 text-rose-400 hover:bg-rose-950/40 font-bold rounded-xl text-xs gap-1.5"
            >
              <Trash2 className="h-4 w-4" /> Clear Done ({completedCount})
            </Button>
          )}
        </div>

        {/* Real-time Progress Bar */}
        <div className="space-y-1.5 pt-2">
          <div className="flex justify-between text-xs font-bold text-slate-200">
            <span>Progress ({completedCount} of {items.length} completed)</span>
            <span className="text-pink-300 font-mono">{progressPercent}%</span>
          </div>
          <div className="h-3 w-full bg-slate-950/60 rounded-full overflow-hidden p-0.5 border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Add New Item Form */}
      <Card className="clay-card p-4 sm:p-5 border-slate-800">
        <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-5">
            <Input
              required
              placeholder="Add item (e.g. Milk, Eggs, Trash bags)..."
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-pink-500 font-medium text-xs sm:text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <Input
              placeholder="Qty (e.g. 2L / 1 pack)"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-pink-500 font-medium text-xs sm:text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <Select value={category} onValueChange={(val) => val && setCategory(val)}>
              <SelectTrigger className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 font-medium text-xs">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Produce">Produce</SelectItem>
                <SelectItem value="Dairy">Dairy</SelectItem>
                <SelectItem value="Meat">Meat & Seafood</SelectItem>
                <SelectItem value="Pantry">Pantry</SelectItem>
                <SelectItem value="Household">Household</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-2">
            <Button
              type="submit"
              disabled={adding}
              className="w-full h-11 clay-btn-primary bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold rounded-xl gap-1 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </form>
      </Card>

      {/* Toolbar - Search & Status Filters (Matching Tasks style) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search list items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-slate-900/80 border-slate-800 text-white rounded-2xl focus:border-pink-500 text-xs sm:text-sm font-medium"
          />
        </div>

        <Tabs value={filterStatus} onValueChange={setFilterStatus} className="w-full sm:w-auto">
          <TabsList className="bg-slate-900/80 border border-slate-800 p-1.5 rounded-2xl flex items-center gap-2 w-full sm:w-auto text-xs font-bold h-auto">
            <TabsTrigger value="all" className="rounded-xl px-4 py-2 data-[state=active]:bg-pink-600 data-[state=active]:text-white">All Items</TabsTrigger>
            <TabsTrigger value="unchecked" className="rounded-xl px-4 py-2 data-[state=active]:bg-pink-600 data-[state=active]:text-white">To Buy</TabsTrigger>
            <TabsTrigger value="done" className="rounded-xl px-4 py-2 data-[state=active]:bg-pink-600 data-[state=active]:text-white">Completed</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="clay-card p-12 text-center text-slate-400 space-y-3">
          <ShoppingBag className="h-12 w-12 mx-auto text-slate-600" />
          <h3 className="font-extrabold text-lg text-white">No items found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
            There are no items matching your search or filters. Use the form above to add new items!
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 ${
                item.is_checked
                  ? 'bg-slate-950/40 border-slate-800/60 opacity-60'
                  : 'clay-card border-slate-800 hover:border-pink-500/40'
              }`}
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <Checkbox
                  checked={item.is_checked}
                  onCheckedChange={() => handleToggleItem(item.id, item.is_checked)}
                  className="h-5 w-5 rounded-lg border-pink-500/60 data-[state=checked]:bg-pink-500 data-[state=checked]:text-white shrink-0"
                />

                <div className="flex items-center gap-2 flex-1 min-w-0 truncate">
                  <span
                    className={`text-sm font-bold truncate ${
                      item.is_checked ? 'line-through text-slate-500' : 'text-slate-100'
                    }`}
                  >
                    {item.title}
                  </span>

                  {item.quantity && (
                    <Badge variant="outline" className="text-[10px] font-mono border-slate-700 text-slate-300 shrink-0">
                      {item.quantity}
                    </Badge>
                  )}

                  {item.category && (
                    <Badge className="clay-badge text-[9px] uppercase px-2 py-0.5 bg-slate-900 text-pink-300 border-pink-500/30 font-bold shrink-0">
                      {item.category}
                    </Badge>
                  )}
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDeleteItem(item.id)}
                className="h-8 w-8 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-xl shrink-0 ml-2"
                title="Delete item"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
