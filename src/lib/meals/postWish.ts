import type { MealType } from '@/lib/meals/mealHelpers'

export async function postMealWish(input: {
  wishText: string
  mealType: MealType
  wishDate: string
  offeringToCook: boolean
}): Promise<{ id: string; offeringToCook: boolean }> {
  const res = await fetch('/api/meals/wish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wishText: input.wishText,
      mealType: input.mealType,
      wishDate: input.wishDate,
      offeringToCook: input.offeringToCook,
    }),
  })

  const data = (await res.json()) as { error?: string; hint?: string; id?: string; offeringToCook?: boolean }
  if (!res.ok) {
    const msg = data.hint ? `${data.error ?? 'Failed to add wish'}. ${data.hint}` : data.error ?? 'Failed to add wish'
    throw new Error(msg)
  }

  if (!data.id) throw new Error('Failed to add wish')

  return {
    id: data.id,
    offeringToCook: data.offeringToCook === true,
  }
}
