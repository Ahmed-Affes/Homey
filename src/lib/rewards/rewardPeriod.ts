import type { Household, Profile } from '@/types/database'

export type RewardPeriodType = 'manual' | 'weekly' | 'biweekly' | 'monthly'

export type RewardWinner = {
  user_id: string
  full_name: string
  points: number
  rank: number
}

export function getRewardPeriodStart(household: Household | null | undefined): Date {
  const raw = household?.reward_period_start
  return raw ? new Date(raw) : new Date(0)
}

export function isPeriodElapsed(
  household: Household | null | undefined,
  now = new Date()
): boolean {
  if (!household?.reward_period_start) return false
  const start = new Date(household.reward_period_start)
  const type = (household.reward_period_type || 'manual') as RewardPeriodType
  if (type === 'manual') return false

  const end = new Date(start)
  if (type === 'weekly') end.setDate(end.getDate() + 7)
  else if (type === 'biweekly') end.setDate(end.getDate() + 14)
  else if (type === 'monthly') end.setMonth(end.getMonth() + 1)

  return now >= end
}

export function computeLeaderboard(
  members: Profile[],
  transactions: { user_id: string; points: number; created_at?: string }[],
  periodStart: Date
): RewardWinner[] {
  const startMs = periodStart.getTime()
  const pointsMap: Record<string, number> = {}
  for (const tx of transactions) {
    if (tx.created_at && new Date(tx.created_at).getTime() < startMs) continue
    pointsMap[tx.user_id] = (pointsMap[tx.user_id] || 0) + tx.points
  }

  const ranked = members
    .map((m) => ({
      user_id: m.user_id,
      full_name: m.full_name,
      points: pointsMap[m.user_id] || 0,
      rank: 0,
    }))
    .sort((a, b) => b.points - a.points)

  ranked.forEach((item, i) => { item.rank = i + 1 })
  return ranked
}

export function periodLabel(type: RewardPeriodType, locale = 'en'): string {
  const labels: Record<RewardPeriodType, Record<string, string>> = {
    manual: { en: 'Manual', fr: 'Manuel', ar: 'يدوي' },
    weekly: { en: 'Weekly', fr: 'Hebdomadaire', ar: 'أسبوعي' },
    biweekly: { en: 'Every 2 weeks', fr: 'Toutes les 2 semaines', ar: 'كل أسبوعين' },
    monthly: { en: 'Monthly', fr: 'Mensuel', ar: 'شهري' },
  }
  return labels[type][locale] || labels[type].en
}
