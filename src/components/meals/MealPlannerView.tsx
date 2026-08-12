'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { toast } from 'sonner'
import {
  ChevronLeft,
  ChevronRight,
  ChefHat,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  MEAL_TYPES,
  getWeekDates,
  missingIngredients,
  parseIngredients,
  toDateStr,
  type MealIngredient,
  type MealPlanRow,
  type MealType,
  type MealWishRow,
} from '@/lib/meals/mealHelpers'

const MEAL_ICONS: Record<MealType, string> = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍎',
}

export function MealPlannerView() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [weekAnchor, setWeekAnchor] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState(() => toDateStr(new Date()))
  const [plans, setPlans] = useState<MealPlanRow[]>([])
  const [wishes, setWishes] = useState<MealWishRow[]>([])
  const [loading, setLoading] = useState(true)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<MealPlanRow | null>(null)
  const [mealType, setMealType] = useState<MealType>('dinner')
  const [dishName, setDishName] = useState('')
  const [chefId, setChefId] = useState('unassigned')
  const [notes, setNotes] = useState('')
  const [ingredients, setIngredients] = useState<MealIngredient[]>([])
  const [newIngTitle, setNewIngTitle] = useState('')
  const [newIngQty, setNewIngQty] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [wishText, setWishText] = useState('')
  const [wishMealType, setWishMealType] = useState<MealType>('dinner')

  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor])
  const weekStart = toDateStr(weekDates[0])
  const weekEnd = toDateStr(weekDates[6])

  const fetchData = useCallback(async () => {
    if (!currentHousehold?.id) return
    setLoading(true)
    try {
      const [{ data: planData }, { data: wishData }] = await Promise.all([
        supabase
          .from('meal_plans')
          .select('*')
          .eq('household_id', currentHousehold.id)
          .gte('meal_date', weekStart)
          .lte('meal_date', weekEnd),
        supabase
          .from('meal_wishes')
          .select('*')
          .eq('household_id', currentHousehold.id)
          .order('created_at', { ascending: false })
          .limit(20),
      ])
      setPlans(
        (planData ?? []).map((p: Record<string, unknown>) => ({
          ...(p as MealPlanRow),
          ingredients: parseIngredients(p.ingredients),
        }))
      )
      setWishes(wishData ?? [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [currentHousehold?.id, supabase, weekStart, weekEnd])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!currentHousehold?.id) return
    const channel = supabase
      .channel(`meals_${currentHousehold.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_plans', filter: `household_id=eq.${currentHousehold.id}` }, () => {
        void fetchData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_wishes', filter: `household_id=eq.${currentHousehold.id}` }, () => {
        void fetchData()
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentHousehold?.id, fetchData, supabase])

  const plansForDay = plans.filter((p) => p.meal_date === selectedDate)
  const todayStr = toDateStr(new Date())
  const todayDinner = plans.find((p) => p.meal_date === todayStr && p.meal_type === 'dinner')

  const openCreate = (type: MealType, prefill?: string) => {
    setEditing(null)
    setMealType(type)
    setDishName(prefill ?? '')
    setChefId(userProfile?.user_id ?? 'unassigned')
    setNotes('')
    setIngredients([])
    setDialogOpen(true)
  }

  const openEdit = (plan: MealPlanRow) => {
    setEditing(plan)
    setMealType(plan.meal_type)
    setDishName(plan.dish_name)
    setChefId(plan.chef_id ?? 'unassigned')
    setNotes(plan.notes ?? '')
    setIngredients(plan.ingredients)
    setDialogOpen(true)
  }

  const handleSaveMeal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !userProfile || !dishName.trim()) return
    setSubmitting(true)
    try {
      const payload = {
        household_id: currentHousehold.id,
        meal_date: selectedDate,
        meal_type: mealType,
        dish_name: dishName.trim(),
        notes: notes.trim() || null,
        chef_id: chefId !== 'unassigned' ? chefId : null,
        ingredients,
        created_by: userProfile.user_id,
      }
      if (editing) {
        const { error } = await supabase.from('meal_plans').update(payload).eq('id', editing.id)
        if (error) throw error
        toast.success(t('meals.updated'))
      } else {
        const { error } = await supabase.from('meal_plans').upsert(payload, {
          onConflict: 'household_id,meal_date,meal_type',
        })
        if (error) throw error
        toast.success(t('meals.saved'))
      }
      setDialogOpen(false)
      void fetchData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('meals.failedSave'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteMeal = async (id: string) => {
    const { error } = await supabase.from('meal_plans').delete().eq('id', id)
    if (error) toast.error(error.message)
    else void fetchData()
  }

  const handleAddWish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !userProfile || !wishText.trim()) return
    try {
      const { error } = await supabase.from('meal_wishes').insert({
        household_id: currentHousehold.id,
        user_id: userProfile.user_id,
        wish_date: selectedDate,
        meal_type: wishMealType,
        wish_text: wishText.trim(),
      })
      if (error) throw error
      setWishText('')
      toast.success(t('meals.wishAdded'))
      void fetchData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('meals.failedWish'))
    }
  }

  const addIngredient = () => {
    if (!newIngTitle.trim()) return
    setIngredients([...ingredients, { title: newIngTitle.trim(), quantity: newIngQty.trim() || undefined, have_it: false }])
    setNewIngTitle('')
    setNewIngQty('')
  }

  const toggleIngredient = (idx: number) => {
    setIngredients(ingredients.map((ing, i) => (i === idx ? { ...ing, have_it: !ing.have_it } : ing)))
  }

  const addMissingToGrocery = async (plan: MealPlanRow) => {
    if (!currentHousehold || !userProfile) return
    const missing = missingIngredients(plan.ingredients)
    if (missing.length === 0) {
      toast.info(t('meals.nothingMissing'))
      return
    }
    try {
      let listId: string | null = null
      const { data: existing } = await supabase
        .from('lists')
        .select('id')
        .eq('household_id', currentHousehold.id)
        .eq('type', 'shopping')
        .ilike('title', '%groc%')
        .limit(1)
        .maybeSingle()

      if (existing) {
        listId = existing.id
      } else {
        const { data: created, error } = await supabase
          .from('lists')
          .insert({
            household_id: currentHousehold.id,
            title: t('meals.defaultGroceryList'),
            type: 'shopping',
            created_by: userProfile.user_id,
          })
          .select('id')
          .single()
        if (error || !created) throw error
        listId = created.id
      }

      await supabase.from('list_items').insert(
        missing.map((m) => ({
          list_id: listId,
          title: m.title,
          quantity: m.quantity ?? '1',
          category: 'Pantry',
          is_checked: false,
        }))
      )
      toast.success(t('meals.addedToGrocery', { count: missing.length }))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('meals.failedGrocery'))
    }
  }

  const memberName = (id: string | null) => members.find((m) => m.user_id === id)?.full_name?.split(' ')[0] ?? t('meals.unassigned')

  if (!currentHousehold) return null

  return (
    <div className="space-y-5">
      {todayDinner && (
        <div className="studio-panel p-4 flex flex-wrap items-center gap-3 bg-gradient-to-r from-amber-500/10 to-orange-500/5 border-amber-500/20">
          <ChefHat className="h-8 w-8 text-amber-500 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">{t('meals.cookingTonight')}</p>
            <p className="text-lg font-bold truncate">{todayDinner.dish_name}</p>
            <p className="text-xs text-muted-foreground">{t('meals.chefLabel')}: {memberName(todayDinner.chef_id)}</p>
          </div>
          {todayDinner.chef_id && (
            <UserAvatar userId={todayDinner.chef_id} name={memberName(todayDinner.chef_id)} className="h-10 w-10" fallbackClassName="bg-amber-600 text-white" />
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={() => setWeekAnchor(new Date(weekAnchor.getTime() - 7 * 86400000))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex gap-1 overflow-x-auto pb-1 flex-1 justify-center">
          {weekDates.map((d) => {
            const ds = toDateStr(d)
            const isSelected = ds === selectedDate
            const isToday = ds === todayStr
            return (
              <button
                key={ds}
                type="button"
                onClick={() => setSelectedDate(ds)}
                className={cn(
                  'flex flex-col items-center min-w-[52px] px-2 py-1.5 rounded-xl text-xs transition-colors shrink-0',
                  isSelected ? 'bg-indigo-600 text-white' : 'bg-secondary/60 hover:bg-secondary',
                  isToday && !isSelected && 'ring-1 ring-indigo-500/40'
                )}
              >
                <span className="font-medium">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className="text-[10px] opacity-80">{d.getDate()}</span>
              </button>
            )
          })}
        </div>
        <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={() => setWeekAnchor(new Date(weekAnchor.getTime() + 7 * 86400000))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {loading ? (
        <div className="studio-panel p-12 text-center text-muted-foreground animate-pulse">{t('common.loading')}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <p className="section-label">{t('meals.planFor', { date: new Date(selectedDate + 'T12:00:00').toLocaleDateString() })}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MEAL_TYPES.map((type) => {
                const plan = plansForDay.find((p) => p.meal_type === type)
                return (
                  <div key={type} className="studio-panel p-3 space-y-2 min-h-[120px] flex flex-col">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        {MEAL_ICONS[type]} {t(`meals.type.${type}`)}
                      </span>
                      {plan ? (
                        <Badge variant="secondary" className="text-[9px]">{memberName(plan.chef_id)}</Badge>
                      ) : (
                        <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => openCreate(type)}>
                          <Plus className="h-3 w-3 mr-0.5" /> {t('common.add')}
                        </Button>
                      )}
                    </div>
                    {plan ? (
                      <>
                        <p className="font-bold text-sm flex-1">{plan.dish_name}</p>
                        {plan.ingredients.length > 0 && (
                          <p className="text-[10px] text-muted-foreground">
                            {missingIngredients(plan.ingredients).length > 0
                              ? t('meals.missingCount', { count: missingIngredients(plan.ingredients).length })
                              : t('meals.allIngredientsReady')}
                          </p>
                        )}
                        <div className="flex gap-1 flex-wrap pt-1">
                          <Button variant="outline" size="sm" className="h-7 text-[10px]" onClick={() => openEdit(plan)}>{t('common.edit')}</Button>
                          {missingIngredients(plan.ingredients).length > 0 && (
                            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-1" onClick={() => addMissingToGrocery(plan)}>
                              <ShoppingCart className="h-3 w-3" /> {t('meals.addToGrocery')}
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="h-7 text-[10px] text-destructive" onClick={() => handleDeleteMeal(plan.id)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-muted-foreground flex-1">{t('meals.emptySlot')}</p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="studio-panel p-4 space-y-3">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-violet-500" /> {t('meals.wishBoard')}
              </p>
              <p className="text-[11px] text-muted-foreground">{t('meals.wishBoardDesc')}</p>
              <form onSubmit={handleAddWish} className="space-y-2">
                <Input placeholder={t('meals.wishPlaceholder')} value={wishText} onChange={(e) => setWishText(e.target.value)} className="h-9 text-sm" />
                <div className="flex gap-2">
                  <Select value={wishMealType} onValueChange={(v) => setWishMealType(v as MealType)}>
                    <SelectTrigger className="h-9 flex-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {MEAL_TYPES.map((mt) => (
                        <SelectItem key={mt} value={mt}>{t(`meals.type.${mt}`)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="submit" size="sm" className="h-9 teal-btn-primary shrink-0">{t('common.add')}</Button>
                </div>
              </form>
              <div className="max-h-48 overflow-y-auto space-y-1.5">
                {wishes.filter((w) => !w.wish_date || w.wish_date === selectedDate).length === 0 ? (
                  <p className="text-[11px] text-muted-foreground text-center py-4">{t('meals.noWishes')}</p>
                ) : (
                  wishes
                    .filter((w) => !w.wish_date || w.wish_date === selectedDate)
                    .map((w) => {
                      const author = members.find((m) => m.user_id === w.user_id)
                      return (
                        <div key={w.id} className="flex items-start gap-2 p-2 rounded-lg bg-secondary/50 text-xs">
                          <UserAvatar userId={w.user_id} name={author?.full_name} src={author?.avatar_url} className="h-6 w-6 shrink-0" fallbackClassName="text-[8px] bg-violet-600 text-white" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium">{w.wish_text}</p>
                            <p className="text-[10px] text-muted-foreground">{author?.full_name?.split(' ')[0]} · {t(`meals.type.${w.meal_type}`)}</p>
                          </div>
                          <Button variant="ghost" size="sm" className="h-6 text-[10px] shrink-0" onClick={() => openCreate(w.meal_type, w.wish_text)}>
                            {t('meals.planIt')}
                          </Button>
                        </div>
                      )
                    })
                )}
              </div>
            </div>

            <div className="studio-panel p-4 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <UtensilsCrossed className="h-4 w-4 text-emerald-500" /> {t('meals.quickTips')}
              </p>
              <ul className="text-[11px] text-muted-foreground space-y-1 list-disc pl-4">
                <li>{t('meals.tip1')}</li>
                <li>{t('meals.tip2')}</li>
                <li>{t('meals.tip3')}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-xl max-w-lg sm:max-w-xl max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? t('meals.editMeal') : t('meals.planMeal')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveMeal} className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">{t('meals.mealType')}</Label>
                <Select value={mealType} onValueChange={(v) => setMealType(v as MealType)}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MEAL_TYPES.map((mt) => (
                      <SelectItem key={mt} value={mt}>{t(`meals.type.${mt}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t('meals.chefLabel')}</Label>
                <Select value={chefId} onValueChange={(v) => setChefId(v ?? 'unassigned')}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">{t('meals.unassigned')}</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.user_id}>{m.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t('meals.dishName')}</Label>
              <Input required value={dishName} onChange={(e) => setDishName(e.target.value)} placeholder={t('meals.dishPlaceholder')} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t('meals.notes')}</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[56px] resize-none text-sm" placeholder={t('meals.notesPlaceholder')} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">{t('meals.ingredients')}</Label>
              <div className="flex gap-2">
                <Input placeholder={t('meals.ingredientName')} value={newIngTitle} onChange={(e) => setNewIngTitle(e.target.value)} className="h-8 text-sm flex-1" />
                <Input placeholder={t('lists.qtyPlaceholder')} value={newIngQty} onChange={(e) => setNewIngQty(e.target.value)} className="h-8 text-sm w-24" />
                <Button type="button" variant="outline" size="sm" className="h-8" onClick={addIngredient}><Plus className="h-3 w-3" /></Button>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {ingredients.map((ing, idx) => (
                  <label key={idx} className="flex items-center gap-2 text-xs p-1.5 rounded-md hover:bg-secondary/50 cursor-pointer">
                    <input type="checkbox" checked={ing.have_it} onChange={() => toggleIngredient(idx)} className="rounded" />
                    <span className={ing.have_it ? 'line-through text-muted-foreground' : ''}>{ing.title}</span>
                    {ing.quantity && <span className="text-muted-foreground font-mono text-[10px]">{ing.quantity}</span>}
                  </label>
                ))}
              </div>
            </div>
            <Button type="submit" disabled={submitting} className="w-full teal-btn-primary h-9">{submitting ? t('common.saving') : t('common.save')}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
