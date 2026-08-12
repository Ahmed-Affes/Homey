import type { Profile } from '@/types/database'

export type WishVoteRow = { wish_id: string; user_id: string }

export function wishVoteStats(
  wishId: string,
  votes: WishVoteRow[],
  members: Profile[],
  currentUserId?: string
) {
  const eligible = members.filter((m) => m.user_id)
  const votedIds = new Set(votes.filter((v) => v.wish_id === wishId).map((v) => v.user_id))
  const voted = eligible.filter((m) => votedIds.has(m.user_id))
  const pending = eligible.filter((m) => !votedIds.has(m.user_id))
  const count = voted.length
  const total = eligible.length
  const ratio = total > 0 ? count / total : 0
  const allVoted = total > 0 && pending.length === 0
  const hasMajority = total > 0 && count >= Math.ceil(total / 2)
  const currentUserVoted = currentUserId ? votedIds.has(currentUserId) : false

  return {
    count,
    total,
    ratio,
    voted,
    pending,
    allVoted,
    hasMajority,
    currentUserVoted,
  }
}

/** Wishes can only be scheduled once half the family voted (or everyone has). */
export function canPlanWishFromStats(stats: ReturnType<typeof wishVoteStats>) {
  return stats.count > 0 && (stats.hasMajority || stats.allVoted)
}

export function leadingWishId(
  wishes: { id: string }[],
  votes: WishVoteRow[],
  members: Profile[]
): string | null {
  if (wishes.length === 0) return null
  let best: { id: string; count: number; allVoted: boolean } | null = null
  for (const w of wishes) {
    const { count, allVoted } = wishVoteStats(w.id, votes, members)
    if (!best || count > best.count || (count === best.count && allVoted && !best.allVoted)) {
      best = { id: w.id, count, allVoted }
    }
  }
  return best && best.count > 0 ? best.id : null
}

export function wishPollStatus(
  wishId: string,
  wishes: { id: string }[],
  votes: WishVoteRow[],
  members: Profile[]
): 'leading' | 'tied' | 'waiting' | 'idle' {
  const stats = wishVoteStats(wishId, votes, members)
  if (stats.count === 0) return 'idle'
  const leadId = leadingWishId(wishes, votes, members)
  if (!leadId) return 'idle'
  const leaders = wishes.filter((w) => wishVoteStats(w.id, votes, members).count === stats.count)
  if (leadId === wishId && stats.allVoted) return 'leading'
  if (leadId === wishId && stats.hasMajority) return 'leading'
  if (leaders.some((w) => w.id === wishId) && leaders.length > 1) return 'tied'
  if (leadId === wishId) return 'waiting'
  return 'idle'
}
