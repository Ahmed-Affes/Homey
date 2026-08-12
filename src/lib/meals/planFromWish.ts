export async function planMealFromWish(input: {
  wishId: string
  mealDate: string
  assignChef: boolean
}): Promise<{ chefId: string | null }> {
  const res = await fetch('/api/meals/plan-from-wish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const data = (await res.json()) as {
    error?: string
    chefId?: string | null
  }

  if (!res.ok) {
    throw new Error(data.error ?? 'Failed to plan meal')
  }

  return { chefId: data.chefId ?? null }
}
