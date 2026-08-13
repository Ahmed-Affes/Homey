import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canApproveTask } from '@/lib/contentPermissions'
import { deriveTaskStatus } from '@/lib/tasks/taskHelpers'
import { emitHouseholdNotification } from '@/lib/notifications/server'
import type { TaskProofType, UserRole } from '@/types/database'

type ProofItem = {
  kind: 'photo' | 'text' | 'note' | 'file' | 'audio'
  content: string
  created_at: string
  file_name?: string
}

async function getAuthContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, household_id, role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile?.household_id) return null
  return { supabase, user, profile }
}

async function uploadProofFiles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  admin: ReturnType<typeof createAdminClient>,
  taskId: string,
  userId: string,
  files: File[],
  kind: 'photo' | 'file' | 'audio'
) {
  const uploaded: Array<{ url: string; fileName: string; kind: 'photo' | 'file' | 'audio' }> = []
  for (const file of files) {
    if (!file.size) continue
    const ext = file.name.split('.').pop() || (kind === 'photo' ? 'jpg' : kind === 'audio' ? 'webm' : 'bin')
    const path = `${taskId}/${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const buffer = Buffer.from(await file.arrayBuffer())
    const contentType =
      file.type ||
      (kind === 'photo' ? 'image/jpeg' : kind === 'audio' ? 'audio/webm' : 'application/octet-stream')

    let { error } = await supabase.storage.from('task-proofs').upload(path, buffer, {
      contentType,
      upsert: false,
    })

    if (error) {
      const retry = await admin.storage.from('task-proofs').upload(path, buffer, { contentType, upsert: false })
      if (retry.error) throw retry.error
    }

    const { data } = supabase.storage.from('task-proofs').getPublicUrl(path)
    uploaded.push({ url: data.publicUrl, fileName: file.name, kind })
  }
  return uploaded
}

async function syncTaskStatus(admin: ReturnType<typeof createAdminClient>, taskId: string) {
  const { data: assignees } = await admin.from('task_assignees').select('*').eq('task_id', taskId)
  const status = deriveTaskStatus(assignees ?? [])
  await admin.from('tasks').update({ status }).eq('id', taskId)
}

function validateProof(
  proofType: TaskProofType,
  photos: File[],
  files: File[],
  audioFiles: File[],
  textProof: string
) {
  if (proofType === 'none') return null
  if (proofType === 'photo' && photos.length === 0) return 'Add at least one photo as proof'
  if (proofType === 'file' && files.length === 0) return 'Attach at least one file as proof'
  if (proofType === 'audio' && audioFiles.length === 0) return 'Record or attach a voice message as proof'
  if (proofType === 'media') {
    const hasProof =
      photos.length > 0 || files.length > 0 || audioFiles.length > 0 || textProof.trim().length > 0
    if (!hasProof) return 'Add a photo, file, voice message, or written answer as proof'
  }
  if (proofType === 'text' && !textProof.trim()) return 'Written proof is required'
  return null
}

export async function POST(request: Request) {
  try {
    const ctx = await getAuthContext()
    if (!ctx) return NextResponse.json({ error: 'Authentication required' }, { status: 401 })

    const { supabase, user, profile } = ctx
    const admin = createAdminClient()
    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData()
      const action = String(form.get('action') || '')
      const taskId = String(form.get('taskId') || '')

      if (action !== 'complete' || !taskId) {
        return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
      }

      const note = String(form.get('note') || '').trim()
      const textProof = String(form.get('textProof') || '').trim()
      const photos = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0)
      const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)
      const audioFiles = form.getAll('audio').filter((f): f is File => f instanceof File && f.size > 0)

      const { data: task } = await supabase
        .from('tasks')
        .select('*, assignees:task_assignees(*)')
        .eq('id', taskId)
        .single()

      if (!task || task.household_id !== profile.household_id) {
        return NextResponse.json({ error: 'Task not found' }, { status: 404 })
      }

      const mine = task.assignees?.find((a: { user_id: string }) => a.user_id === user.id)
      if (!mine || mine.status !== 'in_progress') {
        return NextResponse.json({ error: 'You cannot complete this chore right now' }, { status: 403 })
      }

      const proofType = (task.proof_type ?? 'none') as TaskProofType
      const proofError = validateProof(proofType, photos, files, audioFiles, textProof)
      if (proofError) return NextResponse.json({ error: proofError }, { status: 400 })

      const now = new Date().toISOString()
      const proofItems: ProofItem[] = []

      if (textProof) proofItems.push({ kind: 'text', content: textProof, created_at: now })
      if (note) proofItems.push({ kind: 'note', content: note, created_at: now })

      const photoUploads = photos.length
        ? await uploadProofFiles(supabase, admin, taskId, user.id, photos, 'photo')
        : []
      const fileUploads = files.length
        ? await uploadProofFiles(supabase, admin, taskId, user.id, files, 'file')
        : []
      const audioUploads = audioFiles.length
        ? await uploadProofFiles(supabase, admin, taskId, user.id, audioFiles, 'audio')
        : []

      for (const item of photoUploads) {
        proofItems.push({ kind: 'photo', content: item.url, created_at: now, file_name: item.fileName })
      }
      for (const item of fileUploads) {
        proofItems.push({ kind: 'file', content: item.url, created_at: now, file_name: item.fileName })
      }
      for (const item of audioUploads) {
        proofItems.push({ kind: 'audio', content: item.url, created_at: now, file_name: item.fileName })
      }

      const primaryPhoto = photoUploads[0]?.url ?? mine.photo_proof_url ?? null

      const { error: updateErr } = await admin
        .from('task_assignees')
        .update({
          status: 'completed',
          completed_at: now,
          photo_proof_url: primaryPhoto,
          completion_note: note || textProof || null,
          proof_items: proofItems,
        })
        .eq('task_id', taskId)
        .eq('user_id', user.id)

      if (updateErr) throw updateErr

      await syncTaskStatus(admin, taskId)

      if (task.created_by) {
        await emitHouseholdNotification({
          householdId: profile.household_id,
          type: 'task.completed',
          actorUserId: user.id,
          actorName: profile.full_name || 'Someone',
          targetUserIds: [task.created_by],
          metadata: { title: task.title, taskId: task.id },
        })
      }

      return NextResponse.json({ success: true })
    }

    const body = await request.json()
    const { action, taskId, assigneeUserId } = body as {
      action: string
      taskId: string
      assigneeUserId?: string
    }

    if (!action || !taskId) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    }

    const { data: task } = await supabase
      .from('tasks')
      .select('*, assignees:task_assignees(*)')
      .eq('id', taskId)
      .single()

    if (!task || task.household_id !== profile.household_id) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    if (action === 'start') {
      const mine = task.assignees?.find((a: { user_id: string }) => a.user_id === user.id)
      if (!mine || mine.status !== 'pending') {
        return NextResponse.json({ error: 'Cannot start this chore' }, { status: 403 })
      }

      const { error } = await admin
        .from('task_assignees')
        .update({ status: 'in_progress' })
        .eq('task_id', taskId)
        .eq('user_id', user.id)
      if (error) throw error

      await syncTaskStatus(admin, taskId)

      if (task.created_by) {
        await emitHouseholdNotification({
          householdId: profile.household_id,
          type: 'task.started',
          actorUserId: user.id,
          actorName: profile.full_name || 'Someone',
          targetUserIds: [task.created_by],
          metadata: { title: task.title, taskId: task.id },
        })
      }

      return NextResponse.json({ success: true })
    }

    if (action === 'approve') {
      if (!canApproveTask(task.created_by, user.id, profile.role as UserRole)) {
        return NextResponse.json({ error: 'Only a parent can approve completions' }, { status: 403 })
      }
      if (!assigneeUserId) {
        return NextResponse.json({ error: 'Assignee required' }, { status: 400 })
      }

      const assignee = task.assignees?.find((a: { user_id: string }) => a.user_id === assigneeUserId)
      if (!assignee || assignee.status !== 'completed') {
        return NextResponse.json({ error: 'No completion to approve' }, { status: 400 })
      }

      const { error: approveErr } = await admin
        .from('task_assignees')
        .update({ status: 'approved' })
        .eq('task_id', taskId)
        .eq('user_id', assigneeUserId)
      if (approveErr) throw approveErr

      await syncTaskStatus(admin, taskId)

      if (task.points > 0) {
        const penalty = (assignee as { penalty_points?: number }).penalty_points ?? 0
        const reward = Math.max(0, task.points - penalty)
        if (reward > 0) {
          await admin.from('points_transactions').insert({
            user_id: assigneeUserId,
            points: reward,
            reason: penalty > 0
              ? `Completed overdue chore: ${task.title} (−${penalty} penalty)`
              : `Completed task: ${task.title}`,
          })
          await emitHouseholdNotification({
            householdId: profile.household_id,
            type: 'points.earned',
            actorUserId: user.id,
            actorName: profile.full_name || 'Someone',
            targetUserIds: [assigneeUserId],
            metadata: { title: task.title, points: reward, taskId: task.id },
          })
        }
      }

      await emitHouseholdNotification({
        householdId: profile.household_id,
        type: 'task.approved',
        actorUserId: user.id,
        actorName: profile.full_name || 'Someone',
        targetUserIds: [assigneeUserId],
        metadata: { title: task.title, taskId: task.id },
      })

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Task action failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
