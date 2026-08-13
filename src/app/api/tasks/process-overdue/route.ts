import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { emitHouseholdNotification } from '@/lib/notifications/server'

const ARCHIVE_AFTER_DAYS = 14

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, household_id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile?.household_id) return NextResponse.json({ error: 'No household' }, { status: 403 })

    const admin = createAdminClient()
    const householdId = profile.household_id
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const { data: overdueCandidates } = await admin
      .from('tasks')
      .select('id, title, points, due_date, status, assignees:task_assignees(user_id, status, penalty_points)')
      .eq('household_id', householdId)
      .is('archived_at', null)
      .is('penalty_applied_at', null)
      .not('due_date', 'is', null)
      .lt('due_date', todayStart.toISOString())
      .in('status', ['pending', 'in_progress'])

    let penalized = 0

    for (const task of overdueCandidates ?? []) {
      const penalty = Math.max(1, Math.floor((task.points || 0) / 2))
      const now = new Date().toISOString()

      await admin
        .from('tasks')
        .update({ overdue_at: now, penalty_applied_at: now })
        .eq('id', task.id)

      const assignees = (task.assignees ?? []) as { user_id: string; status: string; penalty_points: number }[]
      for (const a of assignees) {
        if (a.status !== 'pending' && a.status !== 'in_progress') continue
        if (penalty <= 0) continue

        await admin
          .from('task_assignees')
          .update({ penalty_points: penalty })
          .eq('task_id', task.id)
          .eq('user_id', a.user_id)

        await admin.from('points_transactions').insert({
          user_id: a.user_id,
          points: -penalty,
          reason: `Missed deadline: ${task.title}`,
        })

        await emitHouseholdNotification({
          householdId,
          type: 'task.overdue',
          actorUserId: user.id,
          actorName: profile.full_name || 'Homey',
          targetUserIds: [a.user_id],
          metadata: { title: task.title, points: penalty, taskId: task.id },
          link: '/tasks',
        })
      }
      penalized++
    }

    const archiveCutoff = new Date()
    archiveCutoff.setDate(archiveCutoff.getDate() - ARCHIVE_AFTER_DAYS)

    const { data: toArchive } = await admin
      .from('tasks')
      .select('id')
      .eq('household_id', householdId)
      .is('archived_at', null)
      .not('overdue_at', 'is', null)
      .lt('overdue_at', archiveCutoff.toISOString())
      .in('status', ['pending', 'in_progress', 'overdue'])

    for (const row of toArchive ?? []) {
      await admin.from('tasks').update({ archived_at: new Date().toISOString() }).eq('id', row.id)
    }

    return NextResponse.json({
      success: true,
      penalized,
      archived: toArchive?.length ?? 0,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Overdue processing failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
