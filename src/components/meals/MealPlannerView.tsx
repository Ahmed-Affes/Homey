'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
  canManageMealPlan,
  canUpdateMealProgress,
  getCurrentMealFocusType,
  getTodayMealFocus,
  type MealIngredient,
  type MealPlanRow,
  type MealType,
  type MealWishRow,
} from '@/lib/meals/mealHelpers'
import { toggleMealWishVote } from '@/lib/meals/wishVote'
import { postMealWish } from '@/lib/meals/postWish'
import { planMealFromWish } from '@/lib/meals/planFromWish'
import {
  clearWishOfferingOverride,
  resolveWishOffering,
  setWishOfferingOverride,
} from '@/lib/meals/wishOfferingStorage'
import { PlanMealDialog } from '@/components/meals/PlanMealDialog'
import { MealWishVoteCard } from '@/components/meals/MealWishVoteCard'
import { leadingWishId, wishVoteStats, canPlanWishFromStats } from '@/lib/meals/wishVoteProgress'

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
  const [createDefaults, setCreateDefaults] = useState<{ mealType: MealType; dishName?: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [wishText, setWishText] = useState('')
  const [wishMealType, setWishMealType] = useState<MealType>(() => getCurrentMealFocusType())
  const [offeringToCook, setOfferingToCook] = useState(false)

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

      const wishList = (wishData ?? []).map((w: Record<string, unknown>) => ({
        ...(w as MealWishRow),
        chef_pitch: (w.chef_pitch as string | null) ?? null,
        offering_to_cook: resolveWishOffering(String(w.id), w.offering_to_cook),
      }))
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
    if (selectedDate === todayStr) {
      setWishMealType(getCurrentMealFocusType())
    }
  }, [selectedDate, todayStr])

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
  const todayFocus = useMemo(() => getTodayMealFocus(plans, todayStr), [plans, todayStr])
  const focusMealLabel = t(`meals.type.${todayFocus.mealType}`)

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

  const familyPickWish = useMemo(() => {
    const leadId = leadingWishId(dayWishes, votes, members)
    if (!leadId) return null
    const wish = dayWishes.find((w) => w.id === leadId)
    if (!wish) return null
    const stats = wishVoteStats(wish.id, votes, members, userProfile?.user_id)
    if (!canPlanWishFromStats(stats)) return null
    return { wish, stats }
  }, [dayWishes, votes, members, userProfile?.user_id])

  const planWish = async (wish: MealWishRow) => {
    const stats = wishVoteStats(wish.id, votes, members, userProfile?.user_id)
    if (!canPlanWishFromStats(stats)) {
      toast.error(t('meals.needVotesToPlan'))
      return
    }
    if (!currentHousehold || !userProfile) return

    setSubmitting(true)
    try {
      const { chefId } = await planMealFromWish({
        wishId: wish.id,
        mealDate: selectedDate,
        assignChef: wish.offering_to_cook,
      })

      clearWishOfferingOverride(wish.id)

      toast.success(t('meals.saved'))
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'meal.planned',
        metadata: { title: wish.wish_text.trim(), actor: userProfile.full_name ?? 'Someone' },
        link: '/meals',
      })
      if (chefId && chefId !== userProfile.user_id) {
        void emitNotification({
          householdId: currentHousehold.id,
          type: 'meal.chef_assigned',
          metadata: { title: wish.wish_text.trim(), name: memberName(chefId), actor: userProfile.full_name ?? 'Someone' },
          targetUserIds: [chefId],
          link: '/meals',
        })
      }
      void fetchData(true)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('meals.failedSave'))
    } finally {
      setSubmitting(false)
    }
  }

  const openCreate = (type: MealType, prefill?: string) => {
    setEditing(null)
    setPlanFromWish(null)
    setCreateDefaults({ mealType: type, dishName: prefill })
    setDialogOpen(true)
  }

  const openEdit = (plan: MealPlanRow) => {
    if (!canManageMealPlan(plan, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('meals.cannotEditOthersMeal'))
      return
    }
    setEditing(plan)
    setPlanFromWish(null)
    setCreateDefaults(null)
    setDialogOpen(true)
  }

  const handleSaveMeal = async ({
    mealType,
    dishName,
    chefId,
    notes,
    ingredients,
  }: {
    mealType: MealType
    dishName: string
    chefId: string
    notes: string
    ingredients: MealIngredient[]
  }) => {
    if (!currentHousehold || !userProfile || !dishName.trim()) return
    if (editing && !canManageMealPlan(editing, userProfile.user_id, userProfile.role)) {
      toast.error(t('meals.cannotEditOthersMeal'))
      return
    }
    setSubmitting(true)
    try {
      const chef = chefId !== 'unassigned' ? chefId : null
      const baseFields = {
        meal_date: selectedDate,
        meal_type: mealType,
        dish_name: dishName.trim(),
        notes: notes.trim() || null,
        chef_id: chef,
        requested_by: planFromWish?.user_id ?? editing?.requested_by ?? null,
        status: editing?.status ?? ('planned' as const),
        ingredients,
      }

      if (editing) {
        const { error } = await supabase.from('meal_plans').update(baseFields).eq('id', editing.id)
        if (error) throw error
        toast.success(t('meals.updated'))
      } else {
        const existing = plans.find((p) => p.meal_date === selectedDate && p.meal_type === mealType)
        if (existing) {
          if (!canManageMealPlan(existing, userProfile.user_id, userProfile.role)) {
            throw new Error(t('meals.slotTaken'))
          }
          const { error } = await supabase.from('meal_plans').update(baseFields).eq('id', existing.id)
          if (error) throw error
          toast.success(t('meals.updated'))
        } else {
          const { error } = await supabase.from('meal_plans').insert({
            ...baseFields,
            household_id: currentHousehold.id,
            created_by: userProfile.user_id,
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
    if (!canUpdateMealProgress(plan, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('meals.cannotEditOthersMeal'))
      return
    }
    const { error } = await supabase.from('meal_plans').update({ status }).eq('id', plan.id)
    if (error) toast.error(error.message)
    else {
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, status } : p)))
      void fetchData(true)
    }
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
    setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, chef_id: userProfile.user_id } : p)))
    void fetchData(true)
  }

  const handleDeleteMeal = async (id: string) => {
    const plan = plans.find((p) => p.id === id)
    if (plan && !canManageMealPlan(plan, userProfile?.user_id, userProfile?.role)) {
      toast.error(t('meals.cannotEditOthersMeal'))
      return
    }
    const previous = plans
    setPlans((prev) => prev.filter((p) => p.id !== id))
    const { error } = await supabase.from('meal_plans').delete().eq('id', id)
    if (error) {
      setPlans(previous)
      toast.error(error.message)
    }
  }

  const handleAddWish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !userProfile || !wishText.trim()) return
    const title = wishText.trim()
    try {
      const { id, offeringToCook: storedOffering } = await postMealWish({
        wishText: title,
        mealType: wishMealType,
        wishDate: selectedDate,
        offeringToCook,
      })
      if (storedOffering) {
        setWishOfferingOverride(id, true)
      }
      setWishText('')
      setOfferingToCook(false)
      toast.success(t('meals.wishAdded'))
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'meal.wish_added',
        metadata: { title, meal: t(`meals.type.${wishMealType}`), actor: userProfile.full_name ?? 'Someone' },
        excludeUserIds: [userProfile.user_id],
        link: '/meals',
      })
      void fetchData(true)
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
      await toggleMealWishVote(wishId, voted)
      void fetchData(true)
    } catch (err: unknown) {
      setVotes(previous)
      toast.error(err instanceof Error ? err.message : t('meals.failedVote'))
    }
  }

  const handleDeleteWish = async (id: string) => {
    const previousWishes = wishes
    const previousVotes = votes
    setWishes((prev) => prev.filter((w) => w.id !== id))
    setVotes((prev) => prev.filter((v) => v.wish_id !== id))
    const { error } = await supabase.from('meal_wishes').delete().eq('id', id)
    if (error) {
      setWishes(previousWishes)
      setVotes(previousVotes)
      toast.error(error.message)
    }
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

        {todayFocus.plan ? (
          <div className="rounded-xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 to-orange-500/5 p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                {MEAL_ICONS[todayFocus.mealType]} {todayFocus.plan.status === 'cooking' ? t('meals.cookingNow') : t('meals.upNext')} · {focusMealLabel}
              </p>
              <p className="text-lg font-bold truncate">{todayFocus.plan.dish_name}</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <p className="text-xs text-muted-foreground">{t('meals.chefLabel')}: {memberName(todayFocus.plan.chef_id)}</p>
                <Badge className={cn('text-[9px]', STATUS_STYLE[todayFocus.plan.status])}>{t(`meals.status.${todayFocus.plan.status}`)}</Badge>
              </div>
            </div>
            {todayFocus.plan.chef_id && (
              <UserAvatar userId={todayFocus.plan.chef_id} name={memberName(todayFocus.plan.chef_id)} className="h-11 w-11" fallbackClassName="bg-amber-600 text-white" />
            )}
            <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
              {!todayFocus.plan.chef_id && userProfile && (
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => void volunteerAsChef(todayFocus.plan!)}>
                  <HandMetal className="h-3.5 w-3.5" /> {t('meals.illCook')}
                </Button>
              )}
              {todayFocus.plan.status === 'planned' && todayFocus.plan.chef_id === userProfile?.user_id && (
                <Button size="sm" className="h-8 text-xs gap-1 teal-btn-primary" onClick={() => void updateStatus(todayFocus.plan!, 'cooking')}>
                  <Flame className="h-3.5 w-3.5" /> {t('meals.startCooking')}
                </Button>
              )}
              {todayFocus.plan.status === 'cooking' && todayFocus.plan.chef_id === userProfile?.user_id && (
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => void updateStatus(todayFocus.plan!, 'done')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t('meals.markDone')}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/80 p-4 text-center space-y-3">
            <p className="text-sm text-muted-foreground">{t('meals.nothingPlannedToday')}</p>
            {todayFocus.unplannedMain.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{t('meals.stillOpenToday')}</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {todayFocus.unplannedMain.map((type) => (
                    <Button
                      key={type}
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1"
                      onClick={() => { setSelectedDate(todayStr); openCreate(type) }}
                    >
                      {MEAL_ICONS[type]} {t(`meals.type.${type}`)}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MEAL_TYPES.map((type) => {
            const plan = todayPlans.find((p) => p.meal_type === type)
            return (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setSelectedDate(todayStr)
                  if (plan) {
                    if (canManageMealPlan(plan, userProfile?.user_id, userProfile?.role)) openEdit(plan)
                  } else openCreate(type)
                }}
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
            const hasMeals = plans.some((p) => p.meal_date === ds)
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
                {hasMeals && !isSelected && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-amber-500" />}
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
        <div className="space-y-4">
          {/* Step 1: vote on wishes first */}
          <div className="space-y-3">
            <p className="section-label">{t('meals.stepVote')}</p>

            {familyPickWish && (
              <div className="studio-panel p-4 border-violet-500/30 bg-gradient-to-r from-violet-500/10 to-indigo-500/5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400 flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5" />
                      {familyPickWish.stats.allVoted
                        ? t('meals.familyPickReady')
                        : familyPickWish.stats.hasMajority
                          ? t('meals.majorityPick')
                          : t('meals.currentLeader')}
                    </p>
                    <p className="text-lg font-bold mt-1">{familyPickWish.wish.wish_text}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('meals.votesProgress', { count: familyPickWish.stats.count, total: familyPickWish.stats.total })}
                      {!familyPickWish.stats.allVoted && ` · ${t('meals.nonVotersCanSkip')}`}
                    </p>
                  </div>
                  <Button
                    className="teal-btn-primary shrink-0"
                    size="sm"
                    onClick={() => void planWish(familyPickWish.wish)}
                  >
                    {t('meals.planFamilyPick')}
                  </Button>
                </div>
              </div>
            )}

            <div className="studio-panel p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-violet-500" /> {t('meals.wishBoard')}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">{t('meals.wishBoardDesc')}</p>
                </div>
                <p className="text-[10px] text-muted-foreground rounded-lg bg-secondary/50 border border-border/50 px-2.5 py-2 leading-relaxed max-w-md">
                  {t('meals.voteHowItWorks')}
                </p>
              </div>

              <form onSubmit={handleAddWish} className="flex flex-col sm:flex-row sm:flex-wrap gap-2 rounded-xl border border-border/60 bg-secondary/20 p-3">
                <Input placeholder={t('meals.wishPlaceholder')} value={wishText} onChange={(e) => setWishText(e.target.value)} className="h-9 text-sm flex-1 min-w-[200px]" required />
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer px-1 shrink-0">
                  <input type="checkbox" checked={offeringToCook} onChange={(e) => setOfferingToCook(e.target.checked)} className="rounded border-border" />
                  {t('meals.offeringToCook')}
                </label>
                <Select value={wishMealType} onValueChange={(v) => setWishMealType(v as MealType)}>
                  <SelectTrigger className="h-9 w-full sm:w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MEAL_TYPES.map((mt) => (
                      <SelectItem key={mt} value={mt}>{t(`meals.type.${mt}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="submit" size="sm" className="h-9 teal-btn-primary shrink-0">{t('meals.postWish')}</Button>
              </form>
              <p className="text-[10px] text-muted-foreground -mt-2 px-1">{t('meals.offeringToCookHint')}</p>

              {dayWishes.length === 0 ? (
                <p className="text-[11px] text-muted-foreground text-center py-6">{t('meals.noWishes')}</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {dayWishes.map((w) => (
                    <MealWishVoteCard
                      key={w.id}
                      wish={w}
                      wishes={dayWishes}
                      votes={votes}
                      members={members}
                      currentUserId={userProfile?.user_id}
                      canDelete={w.user_id === userProfile?.user_id || userProfile?.role === 'owner' || userProfile?.role === 'admin'}
                      onVote={() => void toggleVote(w.id)}
                      onPlan={() => void planWish(w)}
                      onDelete={() => void handleDeleteWish(w.id)}
                    />
                  ))}
                </div>
              )}

              <div className="border-t border-border/60 pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-2">
                  <UtensilsCrossed className="h-3.5 w-3.5 text-emerald-500" /> {t('meals.quickTips')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {[t('meals.tip1'), t('meals.tip2'), t('meals.tip3'), t('meals.tip4'), t('meals.tip5')].map((tip) => (
                    <p key={tip} className="text-[10px] text-muted-foreground rounded-lg bg-secondary/40 border border-border/40 px-2.5 py-2 leading-snug">
                      {tip}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: schedule after voting */}
          <div>
            <p className="section-label mb-3">
              {t('meals.stepPlan')} · {new Date(selectedDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {MEAL_TYPES.map((type) => {
                const plan = plansForDay.find((p) => p.meal_type === type)
                const canManage = plan ? canManageMealPlan(plan, userProfile?.user_id, userProfile?.role) : false
                const canProgress = plan ? canUpdateMealProgress(plan, userProfile?.user_id, userProfile?.role) : false
                return (
                  <div key={type} className="studio-panel p-3 space-y-2 flex flex-col">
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
                        <p className="font-bold text-sm">{plan.dish_name}</p>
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
                        <div className="space-y-1.5 pt-1 mt-auto">
                          <div className="flex flex-wrap gap-1">
                            {!plan.chef_id && userProfile && (
                              <Button variant="outline" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void volunteerAsChef(plan)}>
                                <HandMetal className="h-3 w-3" /> {t('meals.illCook')}
                              </Button>
                            )}
                            {canProgress && plan.status === 'planned' && plan.chef_id === userProfile?.user_id && (
                              <Button variant="outline" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void updateStatus(plan, 'cooking')}>
                                <Flame className="h-3 w-3" /> {t('meals.startCooking')}
                              </Button>
                            )}
                            {canProgress && plan.status === 'cooking' && plan.chef_id === userProfile?.user_id && (
                              <Button variant="outline" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void updateStatus(plan, 'done')}>
                                <CheckCircle2 className="h-3 w-3" /> {t('meals.markDone')}
                              </Button>
                            )}
                            {canProgress && plan.status !== 'skipped' && plan.status !== 'done' && (
                              <Button variant="ghost" size="sm" className="h-7 text-[10px] gap-0.5" onClick={() => void updateStatus(plan, 'skipped')}>
                                <SkipForward className="h-3 w-3" /> {t('meals.skipMeal')}
                              </Button>
                            )}
                          </div>
                          {(canManage || missingIngredients(plan.ingredients).length > 0) && (
                            <div className="flex items-center gap-1">
                              {canManage && (
                                <Button variant="outline" size="sm" className="h-7 text-[10px] flex-1" onClick={() => openEdit(plan)}>
                                  {t('common.edit')}
                                </Button>
                              )}
                              {missingIngredients(plan.ingredients).length > 0 && (
                                <Button variant="outline" size="sm" className="h-7 w-7 p-0 shrink-0" title={t('meals.addToGrocery')} onClick={() => addMissingToGrocery(plan)}>
                                  <ShoppingCart className="h-3 w-3" />
                                </Button>
                              )}
                              {canManage && (
                                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0 text-destructive hover:text-destructive" title={t('common.delete')} onClick={() => handleDeleteMeal(plan.id)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">{t('meals.emptySlot')}</p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <PlanMealDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        planFromWish={planFromWish}
        createDefaults={createDefaults}
        selectedDate={selectedDate}
        members={members}
        userProfile={userProfile}
        submitting={submitting}
        onSubmit={handleSaveMeal}
      />
    </div>
  )
}
