'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Plus,
  Trash2,
  ShoppingBag,
  Search,
  Edit2,
  LayoutGrid,
  List as ListIcon,
  Store,
  HandMetal,
  ShoppingCart,
  X,
  AlertTriangle,
} from 'lucide-react'
import { List as ListType, ListItem } from '@/types/database'
import { emitNotification } from '@/lib/notifications/client'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  filterListItems,
  listFilterCounts,
  listItemProgress,
  memberListProgress,
  canToggleListItem,
  canClaimListItem,
  isClaimedByOther,
  findDuplicateItem,
  groupListItemsByCategory,
  listCategories,
  type ListItemFilter,
} from '@/lib/lists/listHelpers'

const CATEGORY_I18N: Record<string, string> = {
  Produce: 'lists.catProduce',
  Dairy: 'lists.catDairy',
  Meat: 'lists.catMeat',
  Pantry: 'lists.catPantry',
  Household: 'lists.catHousehold',
  Other: 'lists.catOther',
}

function categoryLabel(cat: string, t: (key: string) => string) {
  const key = CATEGORY_I18N[cat]
  return key ? t(key) : cat
}

export default function ListDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [list, setList] = useState<ListType | null>(null)
  const [items, setItems] = useState<ListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<ListItemFilter>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [viewMode, setViewMode] = useState<'list' | 'aisle'>('list')
  const [storeMode, setStoreMode] = useState(false)

  // New Item Form State
  const [itemTitle, setItemTitle] = useState('')
  const [quantity, setQuantity] = useState('')
  const [category, setCategory] = useState('Pantry')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [assignedTo, setAssignedTo] = useState<string>('unassigned')
  const [adding, setAdding] = useState(false)

  // Edit Item Modal State
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ListItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editQuantity, setEditQuantity] = useState('')
  const [editCategory, setEditCategory] = useState('Pantry')
  const [editPriority, setEditPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [editAssignedTo, setEditAssignedTo] = useState<string>('unassigned')
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    void fetchListAndItems()

    const channel = supabase
      .channel(`list_items_${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'list_items', filter: `list_id=eq.${id}` }, () => {
        void fetchListAndItems()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lists', filter: `id=eq.${id}` }, () => {
        void fetchListAndItems()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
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

    const duplicate = findDuplicateItem(items, itemTitle)
    if (duplicate) {
      toast.warning(t('lists.duplicateWarning', { title: duplicate.title }), {
        action: userProfile ? {
          label: t('lists.claimInstead'),
          onClick: () => void handleClaimItem(duplicate.id),
        } : undefined,
      })
      return
    }

    setAdding(true)

    try {
      const { data: newItem, error } = await supabase
        .from('list_items')
        .insert({
          list_id: id,
          title: itemTitle.trim(),
          quantity: quantity.trim() || '1',
          category,
          priority,
          is_checked: false,
          assigned_to: assignedTo !== 'unassigned' ? assignedTo : (userProfile?.user_id || null),
        })
        .select()
        .single()

      if (error) throw error

      if (newItem) {
        setItems([newItem, ...items])
        setItemTitle('')
        setQuantity('')
        setPriority('medium')
        setAssignedTo('unassigned')
        toast.success(t('lists.addedItem', { title: newItem.title }))
        if (currentHousehold) {
          void emitNotification({
            householdId: currentHousehold.id,
            type: 'list.item_added',
            metadata: { item: newItem.title, list: list?.title || 'List' },
            link: `/lists/${id}`,
          })
        }
      }
    } catch (err: any) {
      toast.error(err.message || t('lists.failedAddItem'))
    } finally {
      setAdding(false)
    }
  }

  const handleOpenEditItem = (item: ListItem) => {
    setEditingItem(item)
    setEditTitle(item.title)
    setEditQuantity(item.quantity || '')
    setEditCategory(item.category || 'Pantry')
    setEditPriority((item.priority as any) || 'medium')
    setEditAssignedTo(item.assigned_to || 'unassigned')
    setIsEditOpen(true)
  }

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem || !editTitle.trim()) return
    setUpdating(true)

    try {
      const { error } = await supabase
        .from('list_items')
        .update({
          title: editTitle.trim(),
          quantity: editQuantity.trim() || '1',
          category: editCategory,
          priority: editPriority,
          assigned_to: editAssignedTo !== 'unassigned' ? editAssignedTo : null,
        })
        .eq('id', editingItem.id)

      if (error) throw error

      toast.success(t('lists.itemUpdated'))
      setIsEditOpen(false)
      fetchListAndItems()
    } catch (err: any) {
      toast.error(err.message || t('lists.failedUpdateItem'))
    } finally {
      setUpdating(false)
    }
  }

  const handleToggleItem = async (itemId: string, currentChecked: boolean) => {
    const item = items.find((i) => i.id === itemId)
    if (!item || !canToggleListItem(item, userProfile?.user_id, list?.created_by, userProfile?.role)) {
      toast.error(t('lists.cannotToggleItem'))
      return
    }
    try {
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, is_checked: !currentChecked } : i))
      )

      const { error } = await supabase
        .from('list_items')
        .update({
          is_checked: !currentChecked,
          ...( !currentChecked ? { claimed_by: null, claimed_at: null } : {}),
        })
        .eq('id', itemId)

      if (error) {
        toast.error(t('lists.failedUpdateStatus'))
        fetchListAndItems()
      } else if (currentHousehold) {
        const item = items.find((i) => i.id === itemId)
        if (!currentChecked) {
          void emitNotification({
            householdId: currentHousehold.id,
            type: 'list.item_checked',
            metadata: { item: item?.title || 'Item', list: list?.title || 'List' },
            link: `/lists/${id}`,
          })
        } else {
          void emitNotification({
            householdId: currentHousehold.id,
            type: 'list.item_unchecked',
            metadata: { item: item?.title || 'Item', list: list?.title || 'List' },
            link: `/lists/${id}`,
          })
        }
      }
    } catch (err: any) {
      toast.error(t('lists.failedUpdateItem'))
      fetchListAndItems()
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    try {
      const removed = items.find((i) => i.id === itemId)
      const { error } = await supabase.from('list_items').delete().eq('id', itemId)
      if (error) {
        toast.error('Failed to delete: ' + error.message)
        fetchListAndItems()
        return
      }

      if (currentHousehold && removed) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'list.item_removed',
          metadata: { item: removed.title, list: list?.title || 'List' },
          link: `/lists/${id}`,
        })
      }

      setItems((prev) => prev.filter((i) => i.id !== itemId))
      toast.success(t('lists.itemRemoved'))
    } catch (err: any) {
      toast.error(t('lists.failedRemoveItem'))
    }
  }

  const handleStartShopping = async () => {
    if (!userProfile || !list) return
    try {
      const { error } = await supabase
        .from('lists')
        .update({ active_shopper_id: userProfile.user_id, shopping_started_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
      setStoreMode(true)
      toast.success(t('lists.shoppingStarted'))
      if (currentHousehold) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'list.shopping_started',
          metadata: { title: list.title, actor: userProfile.full_name ?? 'Someone' },
          excludeUserIds: [userProfile.user_id],
          link: `/lists/${id}`,
        })
      }
      void fetchListAndItems()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedShopping'))
    }
  }

  const handleStopShopping = async () => {
    if (!userProfile || !list) return
    try {
      await supabase
        .from('list_items')
        .update({ claimed_by: null, claimed_at: null })
        .eq('list_id', id)
        .eq('claimed_by', userProfile.user_id)

      const { error } = await supabase
        .from('lists')
        .update({ active_shopper_id: null, shopping_started_at: null })
        .eq('id', id)
      if (error) throw error
      toast.success(t('lists.shoppingStopped'))
      if (currentHousehold) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'list.shopping_stopped',
          metadata: { title: list.title, actor: userProfile.full_name ?? 'Someone' },
          excludeUserIds: [userProfile.user_id],
          link: `/lists/${id}`,
        })
      }
      void fetchListAndItems()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedShopping'))
    }
  }

  const handleClaimItem = async (itemId: string) => {
    if (!userProfile || !list) return
    const item = items.find((i) => i.id === itemId)
    if (!item || !canClaimListItem(item, userProfile.user_id)) {
      if (item?.claimed_by) {
        const claimer = members.find((m) => m.user_id === item.claimed_by)
        toast.error(t('lists.alreadyClaimed', { name: claimer?.full_name?.split(' ')[0] ?? 'Someone' }))
      }
      return
    }
    try {
      const isRelease = item.claimed_by === userProfile.user_id
      const { error } = await supabase
        .from('list_items')
        .update(
          isRelease
            ? { claimed_by: null, claimed_at: null }
            : { claimed_by: userProfile.user_id, claimed_at: new Date().toISOString() }
        )
        .eq('id', itemId)
      if (error) throw error

      if (currentHousehold && !isRelease) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'list.item_claimed',
          metadata: { item: item.title, list: list.title, actor: userProfile.full_name ?? 'Someone' },
          excludeUserIds: [userProfile.user_id],
          link: `/lists/${id}`,
        })
      }

      void fetchListAndItems()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedClaim'))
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
      toast.success(t('lists.clearedCompleted'))
    } catch (err) {
      toast.error(t('lists.failedClear'))
    }
  }

  const counts = listFilterCounts(items, userProfile?.user_id)
  const myProgress = userProfile ? memberListProgress(items, userProfile.user_id) : { total: 0, done: 0, open: 0 }
  const overall = listItemProgress(items)

  const filteredItems = filterListItems(items, userProfile?.user_id, filterStatus, searchQuery).filter((item) => {
    if (selectedCategory !== 'all' && item.category !== selectedCategory) return false
    return true
  })

  const aisleGroups = groupListItemsByCategory(filteredItems)
  const categories = listCategories(items)

  const completedCount = overall.done
  const progressPercent = overall.total > 0 ? Math.round((completedCount / overall.total) * 100) : 0

  const activeShopper = list?.active_shopper_id ? members.find((m) => m.user_id === list.active_shopper_id) : null
  const isActiveShopper = userProfile?.user_id === list?.active_shopper_id

  const renderItem = (item: ListItem) => {
    const assignee = members.find((m) => m.user_id === item.assigned_to)
    const claimer = item.claimed_by ? members.find((m) => m.user_id === item.claimed_by) : null
    const claimedByMe = item.claimed_by === userProfile?.user_id
    const claimedByOther = isClaimedByOther(item, userProfile?.user_id)
    const canClaim = canClaimListItem(item, userProfile?.user_id)

    return (
      <div
        key={item.id}
        className={`flex items-center justify-between rounded-2xl border transition-all duration-200 ${
          storeMode ? 'p-4 sm:p-5' : 'p-3.5 sm:p-4'
        } ${
          item.is_checked
            ? 'bg-slate-100/50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-60'
            : claimedByOther
              ? 'studio-panel border-amber-500/35 bg-amber-500/[0.04]'
              : claimedByMe
                ? 'studio-panel border-teal-500/40 bg-teal-500/[0.06]'
                : 'studio-panel border-slate-200/80 dark:border-slate-800/80 hover:border-teal-500/40'
        }`}
      >
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <Checkbox
            checked={item.is_checked}
            onCheckedChange={() => handleToggleItem(item.id, item.is_checked)}
            disabled={claimedByOther && !canToggleListItem(item, userProfile?.user_id, list?.created_by, userProfile?.role)}
            className={`rounded-md border-teal-500 data-[state=checked]:bg-teal-600 data-[state=checked]:text-white shrink-0 ${
              storeMode ? 'h-6 w-6' : 'h-5 w-5'
            }`}
          />

          <div className="flex flex-col gap-1 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-1 min-w-0 truncate flex-wrap">
              <span
                className={`font-bold truncate ${storeMode ? 'text-base' : 'text-sm'} ${
                  item.is_checked ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {item.title}
              </span>

              {item.quantity && (
                <Badge variant="outline" className="text-[10px] font-mono border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                  {item.quantity}
                </Badge>
              )}

              {viewMode === 'list' && item.category && (
                <Badge className="teal-badge text-[9px] uppercase px-2 py-0.5 font-extrabold shrink-0">
                  {categoryLabel(item.category, t)}
                </Badge>
              )}

              {item.priority === 'high' && (
                <Badge className="bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-800 text-[9px] uppercase px-2 py-0.5 font-extrabold shrink-0">
                  {t('lists.needMustHave')}
                </Badge>
              )}

              {assignee && (
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-700 dark:text-slate-300 shrink-0">
                  <UserAvatar userId={assignee.user_id} name={assignee.full_name} src={assignee.avatar_url} className="h-3.5 w-3.5" fallbackClassName="text-[8px] bg-teal-600 text-white" />
                  <span>{assignee.full_name?.split(' ')[0]}</span>
                </div>
              )}
            </div>

            {claimer && !item.is_checked && (
              <div className={`inline-flex items-center gap-1.5 text-[10px] font-semibold w-fit px-2 py-0.5 rounded-full ${
                claimedByMe ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}>
                <ShoppingCart className="h-3 w-3 shrink-0" />
                {claimedByMe ? t('lists.youAreBuying') : t('lists.beingBoughtBy', { name: claimer.full_name?.split(' ')[0] ?? 'Someone' })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-2">
          {!item.is_checked && canClaim && (
            <Button
              variant={claimedByMe ? 'default' : 'outline'}
              size={storeMode ? 'default' : 'sm'}
              onClick={() => void handleClaimItem(item.id)}
              className={`rounded-xl gap-1 shrink-0 ${
                storeMode ? 'h-10 px-3 text-xs font-bold' : 'h-8 text-[10px] px-2'
              } ${claimedByMe ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}`}
            >
              <HandMetal className="h-3.5 w-3.5" />
              {claimedByMe ? (storeMode ? t('lists.releaseItem') : t('lists.releaseShort')) : (storeMode ? t('lists.illGrabThis') : t('lists.grabShort'))}
            </Button>
          )}

          {!storeMode && (
            <>
              <Button variant="ghost" size="icon" onClick={() => handleOpenEditItem(item)} className="h-8 w-8 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg" title={t('common.edit')}>
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleDeleteItem(item.id)} className="h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg" title={t('common.delete')}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>
    )
  }

  if (loading) {
    return <div className="text-center py-16 text-slate-500 font-medium">{t('lists.loadingItems')}</div>
  }

  if (!list) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <ShoppingBag className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('lists.notFound')}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('lists.notFoundDesc')}</p>
        <Link href="/lists">
          <Button className="teal-btn-primary text-white font-bold rounded-xl text-xs px-4">
            {t('lists.returnToLists')}
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Banner Studio Panel */}
      <div className="studio-panel ambient-glow-bg p-6 sm:p-8 space-y-4 relative overflow-hidden">
        <div className="flex items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <Link href="/lists">
              <Button size="icon" variant="ghost" className="h-10 w-10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <Badge className="teal-badge text-[10px] uppercase font-extrabold px-2.5 py-0.5">
                  {list?.type || 'Shopping'} List
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">{list?.title || t('lists.sharedList')}</h1>
            </div>
          </div>

          {completedCount > 0 && (
            <Button
              onClick={handleClearCompleted}
              variant="outline"
              size="sm"
              className="border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-extrabold rounded-2xl text-xs gap-1.5 shadow-sm"
            >
              <Trash2 className="h-4 w-4" /> {t('lists.clearDone', { count: completedCount })}
            </Button>
          )}
        </div>

        {/* Member + household progress */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 relative z-10">
          <div className="rounded-xl border border-border/60 bg-background/40 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">{t('lists.householdProgress')}</p>
            <p className="text-sm font-semibold">{overall.done}/{overall.total} {t('lists.completed').toLowerCase()}</p>
          </div>
          {userProfile && myProgress.total > 0 && (
            <div className="rounded-xl border border-teal-500/25 bg-teal-500/5 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1">{t('lists.myItems')}</p>
              <p className="text-sm font-semibold">{myProgress.done}/{myProgress.total} {t('lists.completed').toLowerCase()}</p>
            </div>
          )}
        </div>

        {/* Real-time Progress Bar */}
        <div className="space-y-1.5 pt-2 relative z-10">
          <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>{t('lists.progress', { completed: completedCount, total: items.length })}</span>
            <span className="text-teal-600 dark:text-teal-400 font-mono">{progressPercent}%</span>
          </div>
          <div className="h-3 w-full bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden p-0.5 border border-slate-200 dark:border-slate-800 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active shopper banner */}
      {(activeShopper || isActiveShopper) && (
        <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          isActiveShopper ? 'border-teal-500/30 bg-teal-500/10' : 'border-amber-500/30 bg-amber-500/10'
        }`}>
          <div className="flex items-center gap-3 min-w-0">
            {activeShopper && (
              <UserAvatar userId={activeShopper.user_id} name={activeShopper.full_name} src={activeShopper.avatar_url} className="h-10 w-10 shrink-0" fallbackClassName="bg-teal-600 text-white" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">
                {isActiveShopper ? t('lists.youAreShopping') : t('lists.someoneShopping', { name: activeShopper?.full_name?.split(' ')[0] ?? 'Someone' })}
              </p>
              <p className="text-[11px] text-muted-foreground">{t('lists.shoppingHint')}</p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            {isActiveShopper ? (
              <Button variant="outline" size="sm" className="h-9 rounded-xl gap-1.5 text-xs" onClick={() => void handleStopShopping()}>
                <X className="h-3.5 w-3.5" /> {t('lists.doneShopping')}
              </Button>
            ) : (
              <Button size="sm" className="h-9 teal-btn-primary rounded-xl gap-1.5 text-xs" onClick={() => void handleStartShopping()}>
                <Store className="h-3.5 w-3.5" /> {t('lists.imShoppingToo')}
              </Button>
            )}
          </div>
        </div>
      )}

      {!list?.active_shopper_id && list?.type === 'shopping' && (
        <div className="rounded-2xl border border-dashed border-border/80 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
            <span>{t('lists.noOneShopping')}</span>
          </div>
          <Button size="sm" className="teal-btn-primary h-9 rounded-xl gap-1.5 text-xs" onClick={() => void handleStartShopping()}>
            <Store className="h-3.5 w-3.5" /> {t('lists.startShopping')}
          </Button>
        </div>
      )}

      {/* Add New Item Form */}
      <Card className="studio-panel p-4 sm:p-5 border-slate-200/80 dark:border-slate-800/80">
        <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-4">
            <Input
              required
              placeholder={t('lists.addItemPlaceholder')}
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 focus:border-teal-500 font-medium text-xs sm:text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <Input
              placeholder={t('lists.qtyPlaceholder')}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 focus:border-teal-500 font-medium text-xs sm:text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <Select value={category} onValueChange={(val) => val && setCategory(val)}>
              <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs">
                <SelectValue placeholder={t('lists.category')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Produce">{t('lists.catProduce')}</SelectItem>
                <SelectItem value="Dairy">{t('lists.catDairy')}</SelectItem>
                <SelectItem value="Meat">{t('lists.catMeat')}</SelectItem>
                <SelectItem value="Pantry">{t('lists.catPantry')}</SelectItem>
                <SelectItem value="Household">{t('lists.catHousehold')}</SelectItem>
                <SelectItem value="Other">{t('lists.catOther')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-2">
            <Select value={priority} onValueChange={(val) => setPriority(val as any)}>
              <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs">
                <SelectValue placeholder={t('lists.needNormal')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">{t('lists.needNice')}</SelectItem>
                <SelectItem value="medium">{t('lists.needNormal')}</SelectItem>
                <SelectItem value="high">{t('lists.needMustHave')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-2">
            <Button
              type="submit"
              disabled={adding}
              className="w-full h-11 teal-btn-primary text-white font-extrabold rounded-xl gap-1 text-xs sm:text-sm shadow-md"
            >
              <Plus className="h-4 w-4" /> {t('common.add')}
            </Button>
          </div>
        </form>
      </Card>

      {/* Toolbar - Search, filters & view modes */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder={t('lists.searchItems')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl focus:border-teal-500 text-xs sm:text-sm font-medium shadow-sm"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant={viewMode === 'aisle' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode(viewMode === 'aisle' ? 'list' : 'aisle')}
              className="rounded-xl h-9 gap-1.5 text-xs font-semibold shrink-0"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {viewMode === 'aisle' ? t('lists.listView') : t('lists.shopByAisle')}
            </Button>
            <Button
              type="button"
              variant={storeMode ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                if (!storeMode) {
                  if (!list?.active_shopper_id && userProfile) {
                    void handleStartShopping()
                  } else {
                    setStoreMode(true)
                  }
                } else {
                  setStoreMode(false)
                }
              }}
              className="rounded-xl h-9 gap-1.5 text-xs font-semibold shrink-0"
              title={t('lists.storeModeHint')}
            >
              <Store className="h-3.5 w-3.5" />
              {t('lists.storeMode')}
            </Button>
          </div>
        </div>

        <Tabs value={filterStatus} onValueChange={(v) => setFilterStatus(v as ListItemFilter)} className="w-full">
          <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl flex items-center gap-1.5 w-full text-xs font-bold h-auto shadow-sm flex-wrap">
            <TabsTrigger value="all" className="rounded-xl px-3 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">{t('lists.allItems')} ({counts.all})</TabsTrigger>
            <TabsTrigger value="available" className="rounded-xl px-3 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">{t('lists.upForGrabs')} ({counts.available})</TabsTrigger>
            <TabsTrigger value="my_cart" className="rounded-xl px-3 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">{t('lists.myCart')} ({counts.my_cart})</TabsTrigger>
            <TabsTrigger value="being_bought" className="rounded-xl px-3 py-2 data-[state=active]:bg-amber-600 data-[state=active]:text-white">{t('lists.beingBought')} ({counts.being_bought})</TabsTrigger>
            <TabsTrigger value="done" className="rounded-xl px-3 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white">{t('lists.inCart')} ({counts.done})</TabsTrigger>
          </TabsList>
        </Tabs>

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg transition-colors ${
                selectedCategory === 'all' ? 'bg-teal-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('lists.allAisles')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg transition-colors ${
                  selectedCategory === cat ? 'bg-teal-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {categoryLabel(cat, t)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Edit Item Dialog Modal */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Edit2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">{t('lists.editItem')}</DialogTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('lists.editItemDesc')}</p>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleUpdateItem} className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">{t('lists.itemTitle')}</Label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">{t('lists.quantity')}</Label>
                <Input
                  value={editQuantity}
                  onChange={(e) => setEditQuantity(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">{t('lists.category')}</Label>
                <Select value={editCategory} onValueChange={(val) => val && setEditCategory(val)}>
                  <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs">
                    <SelectValue placeholder={t('lists.category')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Produce">{t('lists.catProduce')}</SelectItem>
                    <SelectItem value="Dairy">{t('lists.catDairy')}</SelectItem>
                    <SelectItem value="Meat">{t('lists.catMeat')}</SelectItem>
                    <SelectItem value="Pantry">{t('lists.catPantry')}</SelectItem>
                    <SelectItem value="Household">{t('lists.catHousehold')}</SelectItem>
                    <SelectItem value="Other">{t('lists.catOther')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">{t('lists.needLevel')}</Label>
                <Select value={editPriority} onValueChange={(val) => setEditPriority(val as any)}>
                  <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs">
                    <SelectValue placeholder={t('lists.needNormal')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">{t('lists.needNice')}</SelectItem>
                    <SelectItem value="medium">{t('lists.needNormal')}</SelectItem>
                    <SelectItem value="high">{t('lists.needMustHave')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">{t('lists.assignee')}</Label>
                <Select value={editAssignedTo} onValueChange={(val) => setEditAssignedTo(val || '')}>
                  <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs">
                    <SelectValue placeholder={t('lists.assignMember')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">{t('lists.unassigned')}</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.user_id}>
                        {m.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              type="submit"
              disabled={updating}
              className="w-full h-12 teal-btn-primary text-white font-bold rounded-2xl shadow-lg mt-2"
            >
              {updating ? t('lists.savingItem') : t('lists.saveItemChanges')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="studio-panel p-12 text-center text-slate-500 space-y-3">
          <ShoppingBag className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{t('lists.noItemsFound')}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto font-medium">
            {t('lists.noItemsDesc')}
          </p>
        </div>
      ) : viewMode === 'aisle' ? (
        <div className="space-y-6">
          {aisleGroups.map(([cat, groupItems]) => (
            <section key={cat} className="space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <ListIcon className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{categoryLabel(cat, t)}</h3>
                <Badge variant="secondary" className="text-[10px] font-mono">{groupItems.length}</Badge>
              </div>
              <div className="space-y-2.5">{groupItems.map(renderItem)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">{filteredItems.map(renderItem)}</div>
      )}
    </div>
  )
}
