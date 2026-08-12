import type { MealType } from '@/lib/meals/mealHelpers'

export async function postMealWish(input: {
  wishText: string
  wishPitch?: string
  mealType: MealType
  wishDate: string
  offeringToCook: boolean
}): Promise<void> {
  const res = await fetch('/api/meals/wish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wishText: input.wishText,
      wishPitch: input.wishPitch,
      mealType: input.mealType,
      wishDate: input.wishDate,
      offeringToCook: input.offeringToCook,
    }),
  })

  const data = (await res.json()) as { error?: string; hint?: string }
  if (!res.ok) {
    const msg = data.hint ? `${data.error ?? 'Failed to add wish'}. ${data.hint}` : data.error ?? 'Failed to add wish'
    throw new Error(msg)
  }
}
