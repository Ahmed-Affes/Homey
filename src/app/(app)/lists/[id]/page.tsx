'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { ListTodo, Plus, Trash2, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { List, ListItem } from '@/types/database'

export default function ListDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const supabase = createClient()

  const [list, setList] = useState<List | null>(null)
  const [items, setItems] = useState<ListItem[]>([])
  const [newItemTitle, setNewItemTitle] = useState('')
  const [quantity, setQuantity] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadList() {
      try {
        const { data: listData } = await supabase.from('lists').select('*').eq('id', id).single()
        if (listData) setList(listData)

        const { data: itemData } = await supabase
          .from('list_items')
          .select('*')
          .eq('list_id', id)
          .order('created_at', { ascending: true })

        if (itemData) setItems(itemData)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadList()

    // Realtime subscription
    const channel = supabase
      .channel(`list_items:${id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'list_items', filter: `list_id=eq.${id}` },
        async () => {
          const { data: refreshed } = await supabase
            .from('list_items')
            .select('*')
            .eq('list_id', id)
            .order('created_at', { ascending: true })
          if (refreshed) setItems(refreshed)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [id])

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newItemTitle.trim()) return

    const titleText = newItemTitle.trim()
    const qtyText = quantity.trim() || null
    setNewItemTitle('')
    setQuantity('')

    try {
      const { data, error } = await supabase
        .from('list_items')
        .insert({
          list_id: id,
          title: titleText,
          quantity: qtyText,
          is_checked: false,
        })
        .select()
        .single()

      if (error) throw error
      if (data) setItems((prev) => [...prev, data])
    } catch (err: any) {
      toast.error(err.message || 'Failed to add item')
    }
  }

  const handleToggleItem = async (itemId: string, currentStatus: boolean) => {
    // Optimistic UI
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, is_checked: !currentStatus } : i)))

    try {
      await supabase.from('list_items').update({ is_checked: !currentStatus }).eq('id', itemId)
    } catch (err: any) {
      toast.error('Failed to update item status')
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId))
    try {
      await supabase.from('list_items').delete().eq('id', itemId)
    } catch (err: any) {
      toast.error('Failed to delete item')
    }
  }

  if (loading) {
    return <div className="text-center py-12 text-slate-400">Loading list details...</div>
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back Button & Title */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.push('/lists')}
          className="h-9 w-9 border-slate-800 bg-slate-900 text-slate-300 hover:text-white rounded-xl"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            {list?.title}
          </h1>
          <p className="text-xs text-slate-400">Real-time checkoff list</p>
        </div>
      </div>

      {/* Add Item Form */}
      <Card className="p-4 bg-slate-900/90 border-slate-800 rounded-2xl">
        <form onSubmit={handleAddItem} className="flex flex-col sm:flex-row gap-3">
          <Input
            placeholder="Add item (e.g. Milk, Eggs, Bread)..."
            value={newItemTitle}
            onChange={(e) => setNewItemTitle(e.target.value)}
            className="flex-1 bg-slate-950 border-slate-800 text-white rounded-xl"
          />
          <Input
            placeholder="Qty (e.g. 2L / 1 pack)"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full sm:w-36 bg-slate-950 border-slate-800 text-white rounded-xl"
          />
          <Button type="submit" className="bg-pink-600 hover:bg-pink-500 text-white font-bold rounded-xl gap-1">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </form>
      </Card>

      {/* Items List */}
      <div className="space-y-2">
        {items.length === 0 ? (
          <Card className="p-12 text-center bg-slate-900/60 border-slate-800 text-slate-400 rounded-2xl">
            <CheckCircle2 className="h-10 w-10 mx-auto mb-2 text-slate-600" />
            <p className="text-sm font-medium">List is empty. Add items above!</p>
          </Card>
        ) : (
          items.map((item) => (
            <Card
              key={item.id}
              className={`p-3.5 border-slate-800 transition-all rounded-xl flex items-center justify-between gap-3 ${
                item.is_checked ? 'bg-slate-950/40 opacity-60' : 'bg-slate-900/90'
              }`}
            >
              <div className="flex items-center gap-3 flex-1">
                <Checkbox
                  checked={item.is_checked}
                  onCheckedChange={() => handleToggleItem(item.id, item.is_checked)}
                  className="h-5 w-5 border-slate-700 data-[state=checked]:bg-pink-600"
                />
                <span className={`text-sm font-medium text-slate-100 ${item.is_checked ? 'line-through text-slate-500' : ''}`}>
                  {item.title}
                </span>
                {item.quantity && (
                  <Badge variant="outline" className="text-[10px] border-slate-700 text-slate-400">
                    {item.quantity}
                  </Badge>
                )}
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDeleteItem(item.id)}
                className="h-8 w-8 text-slate-500 hover:text-rose-400 hover:bg-slate-800"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
