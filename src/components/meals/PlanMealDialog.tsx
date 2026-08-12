'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChefHat, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Profile } from '@/types/database'
import {
  MEAL_TYPES,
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

export interface PlanMealDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: MealPlanRow | null
  planFromWish: MealWishRow | null
  selectedDate: string
  members: Profile[]
  userProfile: Profile | null
  submitting: boolean
  createDefaults?: { mealType: MealType; dishName?: string } | null
  onSubmit: (payload: {
    mealType: MealType
    dishName: string
    chefId: string
    notes: string
    ingredients: MealIngredient[]
  }) => void | Promise<void>
}

export function PlanMealDialog({
  open,
  onOpenChange,
  editing,
  planFromWish,
  createDefaults,
  selectedDate,
  members,
  userProfile,
  submitting,
  onSubmit,
}: PlanMealDialogProps) {
  const { t } = useTranslation()
  const [mealType, setMealType] = useState<MealType>('dinner')
  const [dishName, setDishName] = useState('')
  const [chefId, setChefId] = useState('unassigned')
  const [notes, setNotes] = useState('')
  const [ingredients, setIngredients] = useState<MealIngredient[]>([])
  const [newIngTitle, setNewIngTitle] = useState('')
  const [newIngQty, setNewIngQty] = useState('')

  const chefOptions = useMemo(() => {
    const byUserId = new Map<string, Profile>()
    for (const member of members) {
      if (member.user_id) byUserId.set(member.user_id, member)
    }
    if (userProfile?.user_id && !byUserId.has(userProfile.user_id)) {
      byUserId.set(userProfile.user_id, userProfile)
    }
    return Array.from(byUserId.values())
  }, [members, userProfile])

  useEffect(() => {
    if (!open) return
    if (editing) {
      setMealType(editing.meal_type)
      setDishName(editing.dish_name)
      setChefId(editing.chef_id ?? 'unassigned')
      setNotes(editing.notes ?? '')
      setIngredients(editing.ingredients)
    } else {
      setMealType(createDefaults?.mealType ?? planFromWish?.meal_type ?? 'dinner')
      setDishName(createDefaults?.dishName ?? planFromWish?.wish_text ?? '')
      const wishChef =
        planFromWish?.offering_to_cook !== false && planFromWish?.user_id
          ? planFromWish.user_id
          : userProfile?.user_id ?? 'unassigned'
      setChefId(wishChef)
      setNotes(planFromWish?.chef_pitch ?? '')
      setIngredients([])
    }
    setNewIngTitle('')
    setNewIngQty('')
  }, [open, editing, planFromWish, createDefaults, userProfile?.user_id])

  const selectedChef = chefId === 'unassigned' ? null : chefOptions.find((m) => m.user_id === chefId)
  const dateLabel = new Date(selectedDate + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  const addIngredient = () => {
    if (!newIngTitle.trim()) return
    setIngredients([
      ...ingredients,
      { title: newIngTitle.trim(), quantity: newIngQty.trim() || undefined, have_it: false },
    ])
    setNewIngTitle('')
    setNewIngQty('')
  }

  const removeIngredient = (idx: number) => {
    setIngredients(ingredients.filter((_, i) => i !== idx))
  }

  const toggleIngredient = (idx: number) => {
    setIngredients(ingredients.map((ing, i) => (i === idx ? { ...ing, have_it: !ing.have_it } : ing)))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!dishName.trim()) return
    void onSubmit({ mealType, dishName: dishName.trim(), chefId, notes, ingredients })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-0 gap-0 max-w-[min(100%-2rem,32rem)] overflow-hidden max-h-[90dvh] flex flex-col [&_[data-slot=dialog-close]]:top-5 [&_[data-slot=dialog-close]]:right-5"
        showCloseButton
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="px-6 pt-6 pb-5 border-b border-border/60 shrink-0 bg-gradient-to-br from-amber-500/10 via-transparent to-indigo-500/5">
            <div className="flex items-start gap-4 pr-10">
              <div className="shrink-0 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/25">
                <UtensilsCrossed className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="text-[10px] border-amber-500/25 text-amber-700 dark:text-amber-300">
                    {editing ? t('meals.editMeal') : t('meals.planMeal')}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">{dateLabel}</span>
                </div>
                <h2 className="text-xl font-semibold leading-snug">
                  {editing ? t('meals.editMealTitle') : t('meals.planMealTitle')}
                </h2>
                <p className="text-xs text-muted-foreground">{t('meals.planMealDesc')}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <section className="space-y-2">
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('meals.mealType')}
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAL_TYPES.map((type) => {
                    const active = mealType === type
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setMealType(type)}
                        className={cn(
                          'rounded-xl border px-3 py-2.5 text-left transition-all',
                          active
                            ? 'border-indigo-500/50 bg-indigo-500/10 ring-1 ring-indigo-500/30'
                            : 'border-border/60 bg-secondary/30 hover:border-indigo-500/25 hover:bg-secondary/50'
                        )}
                      >
                        <span className="text-base leading-none">{MEAL_ICONS[type]}</span>
                        <p className={cn('text-xs font-semibold mt-1.5', active && 'text-indigo-600 dark:text-indigo-400')}>
                          {t(`meals.type.${type}`)}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="space-y-2">
                <Label htmlFor="dish-name" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('meals.dishName')}
                </Label>
                <Input
                  id="dish-name"
                  required
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  placeholder={t('meals.dishPlaceholder')}
                  className="h-11 text-base font-medium"
                />
              </section>

              <section className="rounded-xl border border-border/60 bg-secondary/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <ChefHat className="h-3.5 w-3.5 text-amber-500" />
                    {t('meals.pickChef')}
                  </Label>
                  {selectedChef && (
                    <span className="text-[10px] text-muted-foreground truncate max-w-[50%]">
                      {selectedChef.full_name}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setChefId('unassigned')}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all',
                      chefId === 'unassigned'
                        ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                        : 'border-border/60 bg-background/60 hover:border-border'
                    )}
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-muted-foreground text-[10px] font-bold">
                      ?
                    </span>
                    {t('meals.unassigned')}
                  </button>
                  {chefOptions.map((member) => {
                    const active = chefId === member.user_id
                    return (
                      <button
                        key={member.user_id}
                        type="button"
                        onClick={() => setChefId(member.user_id)}
                        className={cn(
                          'inline-flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all min-w-0',
                          active
                            ? 'border-indigo-500/50 bg-indigo-500/10 ring-1 ring-indigo-500/25'
                            : 'border-border/60 bg-background/60 hover:border-indigo-500/20'
                        )}
                      >
                        <UserAvatar
                          userId={member.user_id}
                          name={member.full_name}
                          src={member.avatar_url}
                          className="h-8 w-8 shrink-0"
                          fallbackClassName="text-[10px] bg-indigo-600 text-white"
                        />
                        <span className="truncate max-w-[7rem]">{member.full_name?.split(' ')[0]}</span>
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="space-y-2">
                <Label htmlFor="meal-notes" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('meals.notes')}
                </Label>
                <Textarea
                  id="meal-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="min-h-[72px] resize-none text-sm rounded-xl"
                  placeholder={t('meals.notesPlaceholder')}
                />
              </section>

              <section className="rounded-xl border border-border/60 bg-secondary/20 p-4 space-y-3">
                <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('meals.ingredients')}
                </Label>
                <div className="flex gap-2">
                  <Input
                    placeholder={t('meals.ingredientName')}
                    value={newIngTitle}
                    onChange={(e) => setNewIngTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addIngredient()
                      }
                    }}
                    className="h-9 text-sm flex-1"
                  />
                  <Input
                    placeholder={t('lists.qtyPlaceholder')}
                    value={newIngQty}
                    onChange={(e) => setNewIngQty(e.target.value)}
                    className="h-9 text-sm w-24"
                  />
                  <Button type="button" variant="outline" size="sm" className="h-9 px-3 shrink-0" onClick={addIngredient}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {ingredients.length > 0 ? (
                  <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                    {ingredients.map((ing, idx) => (
                      <li
                        key={`${ing.title}-${idx}`}
                        className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/50 px-2.5 py-2"
                      >
                        <input
                          type="checkbox"
                          checked={ing.have_it}
                          onChange={() => toggleIngredient(idx)}
                          className="rounded border-border"
                        />
                        <span className={cn('text-sm flex-1 min-w-0 truncate', ing.have_it && 'line-through text-muted-foreground')}>
                          {ing.title}
                        </span>
                        {ing.quantity && (
                          <span className="text-[10px] font-mono text-muted-foreground shrink-0">{ing.quantity}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeIngredient(idx)}
                          className="text-muted-foreground hover:text-destructive p-1 shrink-0"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-muted-foreground text-center py-2">{t('meals.noIngredientsYet')}</p>
                )}
              </section>
            </div>

            <div className="shrink-0 border-t border-border/60 px-6 py-4 flex gap-2 bg-background/80 backdrop-blur-sm">
              <Button type="button" variant="outline" className="flex-1 h-10" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={submitting || !dishName.trim()} className="flex-1 h-10 teal-btn-primary">
                {submitting ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
