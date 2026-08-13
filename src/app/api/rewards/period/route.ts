import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isOwnerOrAdmin } from '@/lib/roles'
import { computeLeaderboard, getRewardPeriodStart, type RewardPeriodType } from '@/lib/rewards/rewardPeriod'
import { emitHouseholdNotification } from '@/lib/notifications/server'

async function getAuthContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: membership } = await supabase
    .from('household_members')
    .select('household_id, role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership?.household_id) return null
  return { supabase, user, membership }
}

/** POST — announce winners and start a new reward period (parents/owner only) */
export async function POST() {
  try {
    const ctx = await getAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!isOwnerOrAdmin(ctx.membership.role)) {
      return NextResponse.json({ error: 'Only parents or the household owner can announce winners.' }, { status: 403 })
    }

    const admin = createAdminClient()
    const householdId = ctx.membership.household_id

    const { data: household, error: houseErr } = await admin
      .from('households')
      .select('*')
      .eq('id', householdId)
      .single()
    if (houseErr || !household) throw houseErr || new Error('Household not found')

    const periodStart = getRewardPeriodStart(household)
    const periodEnd = new Date()

    const { data: members } = await admin
      .from('profiles')
      .select('*')
      .eq('household_id', householdId)

    const memberIds = (members ?? []).map((m) => m.user_id)
    const { data: txs } = memberIds.length
      ? await admin.from('points_transactions').select('user_id, points, created_at').in('user_id', memberIds)
      : { data: [] as { user_id: string; points: number; created_at: string }[] }

    const leaderboard = computeLeaderboard(members ?? [], txs ?? [], periodStart)
    const winners = leaderboard.filter((w) => w.points > 0).slice(0, 5)

    const { error: insertErr } = await admin.from('reward_period_results').insert({
      household_id: householdId,
      period_start: periodStart.toISOString(),
      period_end: periodEnd.toISOString(),
      winners,
      announced_by: ctx.user.id,
    })
    if (insertErr) throw insertErr

    const { error: updateErr } = await admin
      .from('households')
      .update({ reward_period_start: periodEnd.toISOString() })
      .eq('id', householdId)
    if (updateErr) throw updateErr

    const { data: actorProfile } = await admin
      .from('profiles')
      .select('full_name')
      .eq('user_id', ctx.user.id)
      .maybeSingle()

    const topName = winners[0]?.full_name || '—'
    const topPts = winners[0]?.points ?? 0

    await emitHouseholdNotification({
      householdId,
      type: 'rewards.announced',
      actorUserId: ctx.user.id,
      actorName: actorProfile?.full_name || 'Parent',
      metadata: {
        winner: topName,
        points: topPts,
        count: winners.length,
      },
    })

    return NextResponse.json({ winners, periodStart, periodEnd })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to announce winners' },
      { status: 500 }
    )
  }
}

/** PATCH — update reward period settings */
export async function PATCH(req: Request) {
  try {
    const ctx = await getAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!isOwnerOrAdmin(ctx.membership.role)) {
      return NextResponse.json({ error: 'Only parents or the household owner can change reward settings.' }, { status: 403 })
    }

    const body = await req.json() as { reward_period_type?: RewardPeriodType }
    const type = body.reward_period_type
    if (!type || !['manual', 'weekly', 'biweekly', 'monthly'].includes(type)) {
      return NextResponse.json({ error: 'Invalid period type' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { error } = await admin
      .from('households')
      .update({ reward_period_type: type })
      .eq('id', ctx.membership.household_id)

    if (error) throw error
    return NextResponse.json({ ok: true, reward_period_type: type })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update settings' },
      { status: 500 }
    )
  }
}
