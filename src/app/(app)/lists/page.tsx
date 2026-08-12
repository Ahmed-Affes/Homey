'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Plus, Edit2 } from 'lucide-react'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { ListsShelfView, type ListWithStats } from '@/components/lists/ListsShelfView'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { emitNotification } from '@/lib/notifications/client'
import { List, ListItem } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import { canEditContent, canDeleteContent } from '@/lib/contentPermissions'

export default function ListsPage() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile } = useHouseholdStore()

  const [lists, setLists] = useState<ListWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editingList, setEditingList] = useState<ListWithStats | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('all')
  const [submitting, setSubmitting] = useState(false)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<'shopping' | 'todo' | 'custom'>('shopping')
  const [editTitle, setEditTitle] = useState('')
  const [editType, setEditType] = useState<'shopping' | 'todo' | 'custom'>('shopping')
  const [deleteTarget, setDeleteTarget] = useState<ListWithStats | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }
    fetchLists()
  }, [currentHousehold])

  async function fetchLists() {
    try {
      const { data: listsData } = await supabase
        .from('lists')
        .select('*')
        .eq('household_id', currentHousehold!.id)
        .order('created_at', { ascending: false })

      if (listsData) {
        const listIds = listsData.map((l: List) => l.id)
        if (listIds.length > 0) {
          const { data: itemsData } = await supabase
            .from('list_items')
            .select('list_id, is_checked')
            .in('list_id', listIds)

          const statsMap: Record<string, { total: number; completed: number }> = {}
          itemsData?.forEach((item: Pick<ListItem, 'list_id' | 'is_checked'>) => {
            if (!statsMap[item.list_id]) statsMap[item.list_id] = { total: 0, completed: 0 }
            statsMap[item.list_id].total += 1
            if (item.is_checked) statsMap[item.list_id].completed += 1
          })

          setLists(listsData.map((l: List) => ({
            ...l,
            totalItems: statsMap[l.id]?.total || 0,
            completedItems: statsMap[l.id]?.completed || 0,
          })))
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
        .insert({ household_id: currentHousehold.id, title: title.trim(), type, created_by: userProfile.user_id })
        .select()
        .single()
      if (error) throw error
      toast.success(t('lists.created', { title: newList.title }))
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'list.created',
        metadata: { title: newList.title },
      })
      setTitle('')
      setType('shopping')
      setIsCreateOpen(false)
      fetchLists()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedCreate'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenEdit = (l: ListWithStats) => {
    if (!canEditContent(l.created_by, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('lists.cannotEdit'))
      return
    }
    setEditingList(l)
    setEditTitle(l.title)
    setEditType(l.type as 'shopping' | 'todo' | 'custom')
    setIsEditOpen(true)
  }

  const handleUpdateList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingList || !editTitle.trim()) return
    setSubmitting(true)
    try {
      const { error } = await supabase.from('lists').update({ title: editTitle.trim(), type: editType }).eq('id', editingList.id)
      if (error) throw error
      toast.success(t('lists.updated'))
      setIsEditOpen(false)
      fetchLists()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedUpdate'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDuplicateList = async (l: ListWithStats) => {
    if (!currentHousehold || !userProfile) return
    try {
      const { data: newList, error: listErr } = await supabase
        .from('lists')
        .insert({ household_id: currentHousehold.id, title: `${l.title} ${t('lists.copySuffix')}`, type: l.type, created_by: userProfile.user_id })
        .select()
        .single()
      if (listErr || !newList) throw listErr

      const { data: items } = await supabase.from('list_items').select('*').eq('list_id', l.id)
      if (items && items.length > 0) {
        await supabase.from('list_items').insert(items.map((i: ListItem) => ({
          list_id: newList.id, title: i.title, quantity: i.quantity, category: i.category, is_checked: false, assigned_to: i.assigned_to,
        })))
      }
      toast.success(t('lists.duplicated', { title: newList.title }))
      fetchLists()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedDuplicate'))
    }
  }

  const handleDeleteList = (listId: string) => {
    const list = lists.find((l) => l.id === listId)
    if (!list || !canDeleteContent(list.created_by, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('lists.cannotDelete'))
      return
    }
    setDeleteTarget(list)
  }

  const confirmDeleteList = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error } = await supabase.from('lists').delete().eq('id', deleteTarget.id)
      if (error) throw error
      setLists((prev) => prev.filter((l) => l.id !== deleteTarget.id))
      toast.success(t('lists.deleted'))
      setDeleteTarget(null)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('lists.failedDelete'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          badge={t('lists.badge')}
          title={t('lists.title')}
          description={t('lists.description')}
          actions={
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger className="teal-btn-primary gap-2 rounded-lg inline-flex items-center h-9 px-4 text-sm font-medium">
                <Plus className="h-4 w-4" /> {t('lists.newList')}
              </DialogTrigger>
              <DialogContent className="rounded-xl max-w-md">
                <DialogHeader>
                  <DialogTitle>{t('lists.createList')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateList} className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('lists.titleLabel')}</Label>
                    <Input required placeholder={t('lists.titlePlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Type</Label>
                    <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="shopping">{t('lists.typeShopping')}</SelectItem>
                        <SelectItem value="todo">{t('lists.typeTodo')}</SelectItem>
                        <SelectItem value="custom">{t('lists.typeCustom')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" disabled={submitting} className="w-full teal-btn-primary">
                    {submitting ? t('lists.creating') : t('lists.createList')}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          }
        />

        <ListsShelfView
          lists={lists}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterType={filterType}
          onFilterChange={setFilterType}
          onEdit={handleOpenEdit}
          onDuplicate={handleDuplicateList}
          onDelete={handleDeleteList}
          canManageList={(l) => canEditContent(l.created_by, userProfile?.user_id, userProfile?.role) || canDeleteContent(l.created_by, userProfile?.user_id, userProfile?.role)}
          loading={loading}
        />

        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="rounded-xl max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Edit2 className="h-4 w-4" /> {t('lists.editList')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleUpdateList} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('lists.titleLabel')}</Label>
                <Input required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Type</Label>
                <Select value={editType} onValueChange={(v) => setEditType(v as typeof editType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="shopping">{t('lists.typeShopping')}</SelectItem>
                    <SelectItem value="todo">{t('lists.typeTodo')}</SelectItem>
                    <SelectItem value="custom">{t('lists.typeCustom')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={submitting} className="w-full teal-btn-primary">
                {submitting ? t('common.saving') : t('common.update')}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t('lists.deleteTitle')}
        description={deleteTarget ? t('lists.deleteConfirm', { title: deleteTarget.title }) : ''}
        confirmLabel={t('lists.deleteAction')}
        onConfirm={confirmDeleteList}
        loading={deleting}
      />
    </PageTransition>
  )
}
