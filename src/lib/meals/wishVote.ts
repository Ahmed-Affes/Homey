export async function toggleMealWishVote(wishId: string, remove: boolean): Promise<void> {
  const res = await fetch('/api/meals/wish-vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wishId, remove }),
  })

  const data = (await res.json()) as { error?: string; hint?: string }
  if (!res.ok) {
    const msg = data.hint ? `${data.error ?? 'Failed to update vote'}. ${data.hint}` : data.error ?? 'Failed to update vote'
    throw new Error(msg)
  }
}
