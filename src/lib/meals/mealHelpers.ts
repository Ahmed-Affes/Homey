export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type MealIngredient = {
  title: string
  quantity?: string
  have_it: boolean
}

export type MealPlanRow = {
  id: string
  household_id: string
  meal_date: string
  meal_type: MealType
  dish_name: string
  notes: string | null
  chef_id: string | null
  requested_by: string | null
  status: 'planned' | 'cooking' | 'done' | 'skipped'
  ingredients: MealIngredient[]
  created_by: string | null
  created_at: string
}

export type MealWishRow = {
  id: string
  household_id: string
  user_id: string
  wish_date: string | null
  meal_type: MealType
  wish_text: string
  chef_pitch: string | null
  offering_to_cook: boolean
  created_at: string
}

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

export const MEAL_STATUSES = ['planned', 'cooking', 'done', 'skipped'] as const

export type MealWishVoteRow = {
  id: string
  wish_id: string
  user_id: string
}

export function toDateStr(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function getWeekDates(anchor: Date): Date[] {
  const d = new Date(anchor)
  const day = d.getDay()
  const start = new Date(d)
  start.setDate(d.getDate() - day)
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    return x
  })
}

export function parseIngredients(raw: unknown): MealIngredient[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((x) => x && typeof x === 'object' && 'title' in x)
    .map((x) => ({
      title: String((x as MealIngredient).title),
      quantity: (x as MealIngredient).quantity,
      have_it: Boolean((x as MealIngredient).have_it),
    }))
}

export function missingIngredients(ingredients: MealIngredient[]) {
  return ingredients.filter((i) => !i.have_it)
}
