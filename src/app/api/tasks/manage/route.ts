import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canDeleteContent, canEditTaskMetadata } from '@/lib/contentPermissions'
import type { UserRole } from '@/types/database'

async function getContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('household_id, role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile?.household_id) return null
  return { supabase, user, profile }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const body = await request.json()
    const { taskId, title, description, priority, points, dueDate, proofType, assigneeIds } = body as {
      taskId: string
      title?: string
      description?: string
      priority?: string
      points?: number
      dueDate?: string | null
      proofType?: string
      assigneeIds?: string[]
    }

    if (!taskId) return NextResponse.json({ error: 'Task ID required' }, { status: 400 })

    const { data: task } = await ctx.supabase
      .from('tasks')
      .select('*, assignees:task_assignees(*)')
      .eq('id', taskId)
      .single()

    if (!task || task.household_id !== ctx.profile.household_id) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    const statuses = (task.assignees ?? []).map((a: { status: string }) => a.status)
    if (!canEditTaskMetadata(task.created_by, ctx.user.id, ctx.profile.role as UserRole, statuses)) {
      return NextResponse.json(
        { error: 'Cannot edit after someone has started, or you lack permission' },
        { status: 403 }
      )
    }

    const admin = createAdminClient()
    const updates: Record<string, unknown> = {}
    if (title?.trim()) updates.title = title.trim()
    if (description !== undefined) updates.description = description?.trim() || null
    if (priority) updates.priority = priority
    if (typeof points === 'number') updates.points = points
    if (dueDate !== undefined) updates.due_date = dueDate ? new Date(dueDate).toISOString() : null
    if (proofType) updates.proof_type = proofType

    if (Object.keys(updates).length > 0) {
      const { error } = await admin.from('tasks').update(updates).eq('id', taskId)
      if (error) throw error
    }

    if (assigneeIds?.length) {
      await admin.from('task_assignees').delete().eq('task_id', taskId)
      await admin.from('task_assignees').insert(
        assigneeIds.map((userId) => ({ task_id: taskId, user_id: userId, status: 'pending' }))
      )
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update task' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await getContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const taskId = searchParams.get('taskId')
    if (!taskId) return NextResponse.json({ error: 'Task ID required' }, { status: 400 })

    const { data: task } = await ctx.supabase
      .from('tasks')
      .select('id, household_id, created_by')
      .eq('id', taskId)
      .single()

    if (!task || task.household_id !== ctx.profile.household_id) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    if (!canDeleteContent(task.created_by, ctx.user.id, ctx.profile.role as UserRole)) {
      return NextResponse.json({ error: 'You cannot delete this chore' }, { status: 403 })
    }

    const admin = createAdminClient()
    const { error } = await admin.from('tasks').delete().eq('id', taskId)
    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete task' },
      { status: 500 }
    )
  }
}
