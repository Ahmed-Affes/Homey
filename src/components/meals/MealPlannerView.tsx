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
  HandMetal,
  Flame,
  CheckCircle2,
  SkipForward,
  ThumbsUp,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import { emitNotification } from '@/lib/notifications/client'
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

const STATUS_STYLE: Record<MealPlanRow['status'], string> = {
  planned: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  cooking: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  done: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  skipped: 'bg-secondary text-muted-foreground',
}

type WishVoteRow = { wish_id: string; user_id: string }

export function MealPlannerView() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [weekAnchor, setWeekAnchor] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState(() => toDateStr(new Date()))
  const [plans, setPlans] = useState<MealPlanRow[]>([])
  const [wishes, setWishes] = useState<MealWishRow[]>([])
  const [votes, setVotes] = useState<WishVoteRow[]>([])
  const [loading, setLoading] = useState(true)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<MealPlanRow | null>(null)
  const [planFromWish, setPlanFromWish] = useState<MealWishRow | null>(null)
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
  const todayStr = toDateStr(new Date())

  const fetchData = useCallback(async (silent = false) => {
    if (!currentHousehold?.id) return
    if (!silent) setLoading(true)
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
          .limit(40),
      ])

      const parsedPlans = (planData ?? []).map((p: Record<string, unknown>) => ({
        ...(p as MealPlanRow),
        ingredients: parseIngredients(p.ingredients),
      }))
      setPlans(parsedPlans)

      const wishList = wishData ?? []
      setWishes(wishList)

      if (wishList.length > 0) {
        const { data: voteData, error: voteError } = await supabase
          .from('meal_wish_votes')
          .select('wish_id, user_id')
          .in('wish_id', wishList.map((w: { id: string }) => w.id))
        if (voteError) throw voteError
        setVotes(voteData ?? [])
      } else {
        setVotes([])
      }
    } catch (err) {
      console.error(err)
      if (!silent) {
        toast.error(err instanceof Error ? err.message : t('meals.failedVote'))
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [currentHousehold?.id, supabase, weekStart, weekEnd, t])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!currentHousehold?.id) return
    const channel = supabase
      .channel(`meals_${currentHousehold.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_plans', filter: `household_id=eq.${currentHousehold.id}` }, () => void fetchData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_wishes', filter: `household_id=eq.${currentHousehold.id}` }, () => void fetchData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_wish_votes' }, () => void fetchData(true))
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [currentHousehold?.id, fetchData, supabase])

  const plansForDay = plans.filter((p) => p.meal_date === selectedDate)
  const todayPlans = plans.filter((p) => p.meal_date === todayStr)
  const todayDinner = todayPlans.find((p) => p.meal_type === 'dinner')

  const memberName = (id: string | null) =>
    members.find((m) => m.user_id === id)?.full_name?.split(' ')[0] ?? t('meals.unassigned')

  const voteCount = (wishId: string) => votes.filter((v) => v.wish_id === wishId).length
  const hasVoted = (wishId: string) => votes.some((v) => v.wish_id === wishId && v.user_id === userProfile?.user_id)

  const dayWishes = useMemo(
    () =>
      [...wishes.filter((w) => !w.wish_date || w.wish_date === selectedDate)].sort(
        (a, b) => voteCount(b.id) - voteCount(a.id)
      ),
    [wishes, selectedDate, votes]
  )

  const openCreate = (type: MealType, prefill?: string, fromWish?: MealWishRow) => {
    setEditing(null)
    setPlanFromWish(fromWish ?? null)
    setMealType(type)
    setDishName(prefill ?? '')
    setChefId(userProfile?.user_id ?? 'unassigned')
    setNotes('')
    setIngredients([])
    setDialogOpen(true)
  }

  const openEdit = (plan: MealPlanRow) => {
    setEditing(plan)
    setPlanFromWish(null)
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
      const chef = chefId !== 'unassigned' ? chefId : null
      const payload = {
        household_id: currentHousehold.id,
        meal_date: selectedDate,
        meal_type: mealType,
        dish_name: dishName.trim(),
        notes: notes.trim() || null,
        chef_id: chef,
        requested_by: planFromWish?.user_id ?? editing?.requested_by ?? null,
        status: editing?.status ?? 'planned',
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
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'meal.planned',
          metadata: { title: dishName.trim(), actor: userProfile.full_name ?? 'Someone' },
          link: '/meals',
        })
      }

      if (chef && chef !== editing?.chef_id) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'meal.chef_assigned',
          metadata: { title: dishName.trim(), name: memberName(chef), actor: userProfile.full_name ?? 'Someone' },
          targetUserIds: [chef],
          link: '/meals',
        })
      }

      if (planFromWish) {
        await supabase.from('meal_wishes').delete().eq('id', planFromWish.id)
      }

      setDialogOpen(false)
      void fetchData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('meals.failedSave'))
    } finally {
      setSubmitting(false)
    }
  }

  const updateStatus = async (plan: MealPlanRow, status: MealPlanRow['status']) => {
    const { error } = await supabase.from('meal_plans').update({ status }).eq('id', plan.id)
    if (error) toast.error(error.message)
    else void fetchData()
  }

  const volunteerAsChef = async (plan: MealPlanRow) => {
    if (!userProfile) return
    const { error } = await supabase
      .from('meal_plans')
      .update({ chef_id: userProfile.user_id })
      .eq('id', plan.id)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success(t('meals.volunteered'))
    void emitNotification({
      householdId: currentHousehold!.id,
      type: 'meal.chef_assigned',
      metadata: { title: plan.dish_name, name: userProfile.full_name ?? 'Someone', actor: userProfile.full_name ?? 'Someone' },
      excludeUserIds: [userProfile.user_id],
      link: '/meals',
    })
    void fetchData()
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
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'meal.wish_added',
        metadata: { title: wishText.trim(), actor: userProfile.full_name ?? 'Someone' },
        excludeUserIds: [userProfile.user_id],
        link: '/meals',
      })
      void fetchData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('meals.failedWish'))
    }
  }

  const toggleVote = async (wishId: string) => {
    if (!userProfile) return
    const voted = hasVoted(wishId)
    const userId = userProfile.user_id
    const previous = votes

    setVotes((prev) =>
      voted
        ? prev.filter((v) => !(v.wish_id === wishId && v.user_id === userId))
        : [...prev, { wish_id: wishId, user_id: userId }]
    )

    try {
      const { error } = voted
        ? await supabase.from('meal_wish_votes').delete().eq('wish_id', wishId).eq('user_id', userId)
        : await supabase.from('meal_wish_votes').insert({ wish_id: wishId, user_id: userId })
      if (error) throw error
      void fetchData(true)
    } catch (err: unknown) {
      setVotes(previous)
      toast.error(err instanceof Error ? err.message : t('meals.failedVote'))
    }
  }

  const handleDeleteWish = async (id: string) => {
    const { error } = await supabase.from('meal_wishes').delete().eq('id', id)
    if (error) toast.error(error.message)
    else void fetchData()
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

  if (!currentHousehold) return null

  return (
    <div className="space-y-4">
      {/* Today hub */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold flex items-center gap-1.5">
            <ChefHat className="h-4 w-4 text-amber-500" /> {t('meals.todayHub')}
          </p>
          <Badge variant="outline" className="text-[10px]">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</Badge>
        </div>

        {todayDinner ? (
          <div className="rounded-xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 to-orange-500/5 p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">{t('meals.cookingTonight')}</p>
              <p className="text-lg font-bold truncate">{todayDinner.dish_name}</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <p className="text-xs text-muted-foreground">{t('meals.chefLabel')}: {memberName(todayDinner.chef_id)}</p>
                <Badge className={cn('text-[9px]', STATUS_STYLE[todayDinner.status])}>{t(`meals.status.${todayDinner.status}`)}</Badge>
              </div>
            </div>
            {todayDinner.chef_id && (
              <UserAvatar userId={todayDinner.chef_id} name={memberName(todayDinner.chef_id)} className="h-11 w-11" fallbackClassName="bg-amber-600 text-white" />
            )}
            <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
              {!todayDinner.chef_id && userProfile && (
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => void volunteerAsChef(todayDinner)}>
                  <HandMetal className="h-3.5 w-3.5" /> {t('meals.illCook')}
                </Button>
              )}
              {todayDinner.status === 'planned' && todayDinner.chef_id === userProfile?.user_id && (
                <Button size="sm" className="h-8 text-xs gap-1 teal-btn-primary" onClick={() => void updateStatus(todayDinner, 'cooking')}>
                  <Flame className="h-3.5 w-3.5" /> {t('meals.startCooking')}
                </Button>
              )}
              {todayDinner.status === 'cooking' && (
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => void updateStatus(todayDinner, 'done')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t('meals.markDone')}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/80 p-4 text-center space-y-2">
            <p className="text-sm text-muted-foreground">{t('meals.noDinnerPlanned')}</p>
            <Button size="sm" className="teal-btn-primary h-8 text-xs" onClick={() => { setSelectedDate(todayStr); openCreate('dinner') }}>
              <Plus className="h-3.5 w-3.5 mr-1" /> {t('meals.planDinner')}
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MEAL_TYPES.map((type) => {
            const plan = todayPlans.find((p) => p.meal_type === type)
            return (
              <button
                key={type}
                type="button"
                onClick={() => { setSelectedDate(todayStr); if (plan) openEdit(plan); else openCreate(type) }}
                className={cn(
                  'rounded-lg border p-2.5 text-left transition-colors hover:border-indigo-500/30',
                  plan ? 'border-border/60 bg-secondary/30' : 'border-dashed border-border/50 bg-transparent'
                )}
              >
                <p className="text-[10px] font-medium text-muted-foreground">{MEAL_ICONS[type]} {t(`meals.type.${type}`)}</p>
                <p className="text-xs font-semibold truncate mt-0.5">{plan ? plan.dish_name : t('meals.notSet')}</p>
                {plan?.chef_id && <p className="text-[10px] text-muted-foreground truncate">{memberName(plan.chef_id)}</p>}
              </button>
            )
          })}
        </div>
      </div>

      {/* Week picker */}
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={() => setWeekAnchor(new Date(weekAnchor.getTime() - 7 * 86400000))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex gap-1 overflow-x-auto pb-1 flex-1 justify-center">
          {weekDates.map((d) => {
            const ds = toDateStr(d)
            const isSelected = ds === selectedDate
            const isToday = ds === todayStr
            const hasDinner = plans.some((p) => p.meal_date === ds && p.meal_type === 'dinner')
            return (
              <button
                key={ds}
                type="button"
                onClick={() => setSelectedDate(ds)}
                className={cn(
                  'relative flex flex-col items-center min-w-[52px] px-2 py-1.5 rounded-xl text-xs transition-colors shrink-0',
                  isSelected ? 'bg-indigo-600 text-white' : 'bg-secondary/60 hover:bg-secondary',
                  isToday && !isSelected && 'ring-1 ring-indigo-500/40'
                )}
              >
                <span className="font-medium">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className="text-[10px] opacity-80">{d.getDate()}</span>
                {hasDinner && !isSelected && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-amber-500" />}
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
                  <div key={type} className="studio-panel p-3 space-y-2 min-h-[130px] flex flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        {MEAL_ICONS[type]} {t(`meals.type.${type}`)}
                      </span>
                      {plan ? (
                        <Badge className={cn('text-[9px] shrink-0', STATUS_STYLE[plan.status])}>{t(`meals.status.${plan.status}`)}</Badge>
                      ) : (
                        <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => openCreate(type)}>
                          <Plus className="h-3 w-3 mr-0.5" /> {t('common.add')}
                        </Button>
                      )}
                    </div>
                    {plan ? (
                      <>
                        <p className="font-bold text-sm flex-1">{plan.dish_name}</p>
                        <div className="flex items-center gap-2">
                          {plan.chef_id ? (
                            <>
                              <UserAvatar userId={plan.chef_id} name={memberName(plan.chef_id)} className="h-5 w-5" fallbackClassName="text-[7px] bg-indigo-600 text-white" />
                              <span className="text-[10px] text-muted-foreground">{memberName(plan.chef_id)}</span>
                            </>
                          ) : (
                            <span className="text-[10px] text-amber-600 dark:text-amber-400">{t('meals.needsChef')}</span>
                          )}
                        </div>
                        {plan.ingredients.length > 0 && (
                          <p className="text-[10px] text-muted-foreground">
                            {missingIngredients(plan.ingredients).length > 0
                              ? t('meals.missingCount', { count: missingIngredients(plan.ingredients).length })
                              : t('meals.allIngredientsReady')}
                          </p>
                        )}
                        <div className="flex gap-1 flex-wrap pt-1">
                          {!plan.chef_id && userProfile && (
                            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void volunteerAsChef(plan)}>
                              <HandMetal className="h-3 w-3" /> {t('meals.illCook')}
                            </Button>
                          )}
                          {plan.status === 'planned' && plan.chef_id === userProfile?.user_id && (
                            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void updateStatus(plan, 'cooking')}>
                              <Flame className="h-3 w-3" />
                            </Button>
                          )}
                          {plan.status === 'cooking' && (
                            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void updateStatus(plan, 'done')}>
                              <CheckCircle2 className="h-3 w-3" />
                            </Button>
                          )}
                          {plan.status !== 'skipped' && plan.status !== 'done' && (
                            <Button variant="ghost" size="sm" className="h-7 text-[10px]" onClick={() => void updateStatus(plan, 'skipped')}>
                              <SkipForward className="h-3 w-3" />
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="h-7 text-[10px]" onClick={() => openEdit(plan)}>{t('common.edit')}</Button>
                          {missingIngredients(plan.ingredients).length > 0 && (
                            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-1" onClick={() => addMissingToGrocery(plan)}>
                              <ShoppingCart className="h-3 w-3" />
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
              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {dayWishes.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground text-center py-4">{t('meals.noWishes')}</p>
                ) : (
                  dayWishes.map((w) => {
                    const author = members.find((m) => m.user_id === w.user_id)
                    const count = voteCount(w.id)
                    return (
                      <div key={w.id} className="flex items-start gap-2 p-2 rounded-lg bg-secondary/50 text-xs">
                        <button
                          type="button"
                          onClick={() => void toggleVote(w.id)}
                          className={cn(
                            'flex flex-col items-center gap-0.5 px-1.5 py-1 rounded-md shrink-0 min-w-[36px] transition-colors',
                            hasVoted(w.id) ? 'bg-violet-600 text-white' : 'bg-background border border-border/60 hover:border-violet-500/40'
                          )}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span className="font-mono text-[10px] font-semibold">{count}</span>
                        </button>
                        <UserAvatar userId={w.user_id} name={author?.full_name} src={author?.avatar_url} className="h-6 w-6 shrink-0" fallbackClassName="text-[8px] bg-violet-600 text-white" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{w.wish_text}</p>
                          <p className="text-[10px] text-muted-foreground">{author?.full_name?.split(' ')[0]} · {t(`meals.type.${w.meal_type}`)}</p>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => openCreate(w.meal_type, w.wish_text, w)}>
                            {t('meals.planIt')}
                          </Button>
                          {(w.user_id === userProfile?.user_id || userProfile?.role === 'owner' || userProfile?.role === 'admin') && (
                            <Button variant="ghost" size="sm" className="h-6 text-[10px] text-destructive" onClick={() => handleDeleteWish(w.id)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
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
                <li>{t('meals.tip4')}</li>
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
