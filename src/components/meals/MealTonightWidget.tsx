'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/components/providers/I18nProvider'
import {
  getTodayMealFocus,
  parseIngredients,
  toDateStr,
  type MealPlanRow,
  type MealWishRow,
} from '@/lib/meals/mealHelpers'
import { toggleMealWishVote } from '@/lib/meals/wishVote'
import { ArrowRight, ChefHat, Sparkles, ThumbsUp } from 'lucide-react'
import { toast } from 'sonner'

type WishVoteRow = { wish_id: string; user_id: string }

export function MealTonightWidget() {
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [todayPlans, setTodayPlans] = useState<MealPlanRow[]>([])
  const [wishes, setWishes] = useState<MealWishRow[]>([])
  const [votes, setVotes] = useState<WishVoteRow[]>([])
  const [loading, setLoading] = useState(true)

  const todayStr = toDateStr(new Date())
  const todayFocus = useMemo(() => getTodayMealFocus(todayPlans, todayStr), [todayPlans, todayStr])
  const focusPlan = todayFocus.plan
  const focusMealLabel = t(`meals.type.${todayFocus.mealType}`)

  const fetchData = useCallback(async (silent = false) => {
    if (!currentHousehold?.id) return
    try {
      const [{ data: planData }, { data: wishData }] = await Promise.all([
        supabase
          .from('meal_plans')
          .select('*')
          .eq('household_id', currentHousehold.id)
          .eq('meal_date', todayStr),
        supabase
          .from('meal_wishes')
          .select('*')
          .eq('household_id', currentHousehold.id)
          .or(`wish_date.eq.${todayStr},wish_date.is.null`)
          .order('created_at', { ascending: false })
          .limit(24),
      ])

      const parsedPlans = (planData ?? []).map((p: Record<string, unknown>) => ({
        ...(p as MealPlanRow),
        ingredients: parseIngredients(p.ingredients),
      }))
      setTodayPlans(parsedPlans)

      const focusType = getTodayMealFocus(parsedPlans, todayStr).mealType
      const wishList = (wishData ?? []).filter(
        (w: { meal_type: string; wish_date: string | null }) =>
          w.meal_type === focusType && (!w.wish_date || w.wish_date === todayStr)
      )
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
  }, [currentHousehold?.id, supabase, todayStr, t])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!currentHousehold?.id) return
    const channel = supabase
      .channel(`meal_widget_${currentHousehold.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_plans', filter: `household_id=eq.${currentHousehold.id}` }, () => void fetchData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_wishes', filter: `household_id=eq.${currentHousehold.id}` }, () => void fetchData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_wish_votes' }, () => void fetchData(true))
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [currentHousehold?.id, fetchData, supabase])

  const memberName = (id: string | null) =>
    members.find((m) => m.user_id === id)?.full_name?.split(' ')[0] ?? t('meals.unassigned')

  const voteCount = (wishId: string) => votes.filter((v) => v.wish_id === wishId).length
  const hasVoted = (wishId: string) => votes.some((v) => v.wish_id === wishId && v.user_id === userProfile?.user_id)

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
    } catch (err) {
      setVotes(previous)
      toast.error(err instanceof Error ? err.message : t('meals.failedVote'))
    }
  }

  const topWishes = useMemo(
    () => [...wishes].sort((a, b) => voteCount(b.id) - voteCount(a.id)).slice(0, 3),
    [wishes, votes]
  )

  if (!currentHousehold || loading) return null

  const statusLabel = focusPlan?.status ? t(`meals.status.${focusPlan.status}`) : null
  const hubLabel =
    focusPlan?.status === 'cooking'
      ? `${t('meals.cookingNow')} · ${focusMealLabel}`
      : `${t('meals.upNext')} · ${focusMealLabel}`

  return (
    <div className="md:col-span-3 lg:col-span-4 studio-panel p-4 min-h-[180px]">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold flex items-center gap-1.5">
          <ChefHat className="h-4 w-4 text-amber-500" /> {hubLabel}
        </p>
        <Link href="/meals">
          <Button variant="ghost" size="sm" className="h-7 text-[10px] text-indigo-500 gap-1">
            {t('meals.openPlanner')} <ArrowRight className="h-3 w-3" />
          </Button>
        </Link>
      </div>

      {focusPlan ? (
        <div className="rounded-lg border border-amber-500/25 bg-gradient-to-r from-amber-500/10 to-orange-500/5 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{focusPlan.dish_name}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {t('meals.chefLabel')}: {memberName(focusPlan.chef_id)}
              </p>
            </div>
            {focusPlan.chef_id && (
              <UserAvatar
                userId={focusPlan.chef_id}
                name={memberName(focusPlan.chef_id)}
                className="h-8 w-8 shrink-0"
                fallbackClassName="bg-amber-600 text-white text-[10px]"
              />
            )}
          </div>
          {statusLabel && (
            <Badge variant="secondary" className="text-[9px] capitalize">{statusLabel}</Badge>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-3 text-center">
          {t('meals.noMealPlanned', { meal: focusMealLabel.toLowerCase() })}
        </p>
      )}

      {topWishes.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border/50">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-violet-500" /> {t('meals.dinnerWishes')}
          </p>
          <div className="space-y-1.5">
            {topWishes.map((w) => {
              const author = members.find((m) => m.user_id === w.user_id)
              return (
                <div key={w.id} className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => void toggleVote(w.id)}
                    className={cn(
                      'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md shrink-0 transition-colors',
                      hasVoted(w.id) ? 'bg-violet-600 text-white' : 'bg-secondary text-muted-foreground hover:bg-secondary/80'
                    )}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    <span className="font-mono text-[10px]">{voteCount(w.id)}</span>
                  </button>
                  <span className="truncate flex-1 font-medium">{w.wish_text}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">{author?.full_name?.split(' ')[0]}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
