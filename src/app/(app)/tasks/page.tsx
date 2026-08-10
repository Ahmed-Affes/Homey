'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { toast } from 'sonner'
import { CheckSquare, Plus, Clock, Award, ShieldCheck, CheckCircle2, User, Filter } from 'lucide-react'
import { Task, TaskPriority, TaskStatus } from '@/types/database'

export default function TasksPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [filter, setFilter] = useState<'all' | 'mine' | 'pending'>('all')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [points, setPoints] = useState(10)
  const [dueDate, setDueDate] = useState('')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  useEffect(() => {
    if (!currentHousehold) return

    async function loadTasks() {
      try {
        const { data } = await supabase
          .from('tasks')
          .select('*, assignees:task_assignees(*, profile:profiles!task_assignees_user_id_fkey(*))')
          .eq('household_id', currentHousehold!.id)
          .order('created_at', { ascending: false })

        if (data) setTasks(data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadTasks()
  }, [currentHousehold])

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !currentHousehold || !userProfile) return

    try {
      const { data: task, error: taskErr } = await supabase
        .from('tasks')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          description: description.trim() || null,
          priority,
          points,
          due_date: dueDate ? new Date(dueDate).toISOString() : null,
          created_by: userProfile.user_id,
          status: 'pending',
        })
        .select()
        .single()

      if (taskErr) throw taskErr

      // Insert assignees
      if (selectedAssignees.length > 0) {
        const assigneeRecords = selectedAssignees.map((uid) => ({
          task_id: task.id,
          user_id: uid,
          status: 'pending',
        }))
        await supabase.from('task_assignees').insert(assigneeRecords)
      }

      toast.success('Task created successfully!')
      setIsCreateOpen(false)
      setTitle('')
      setDescription('')
      setSelectedAssignees([])

      // Refresh tasks
      const { data: refreshed } = await supabase
        .from('tasks')
        .select('*, assignees:task_assignees(*, profile:profiles!task_assignees_user_id_fkey(*))')
        .eq('household_id', currentHousehold.id)
        .order('created_at', { ascending: false })

      if (refreshed) setTasks(refreshed)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create task')
    }
  }

  const handleCompleteTask = async (taskId: string) => {
    try {
      await supabase.from('tasks').update({ status: 'completed' }).eq('id', taskId)
      toast.success('Task marked as completed! Awaiting admin approval.')
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'completed' } : t)))
    } catch (err: any) {
      toast.error(err.message || 'Failed to complete task')
    }
  }

  const handleApproveTask = async (taskId: string, taskPoints: number, createdById: string | null) => {
    try {
      await supabase.from('tasks').update({ status: 'approved' }).eq('id', taskId)

      if (createdById) {
        await supabase.from('points_transactions').insert({
          user_id: createdById,
          points: taskPoints,
          reason: 'Task completion approved',
        })
      }

      toast.success('Task approved & points awarded!')
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'approved' } : t)))
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve task')
    }
  }

  const filteredTasks = tasks.filter((t) => {
    if (filter === 'mine') {
      return t.assignees?.some((a) => a.user_id === userProfile?.user_id)
    }
    if (filter === 'pending') {
      return t.status === 'completed'
    }
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <CheckSquare className="h-6 w-6 text-indigo-400" /> Tasks & Chores
          </h1>
          <p className="text-xs text-slate-400">Manage household chores, due dates, and point rewards</p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger>
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl gap-2 shadow-lg shadow-indigo-600/30 px-4 py-2 flex items-center cursor-pointer text-sm">
              <Plus className="h-4 w-4" /> Create Task
            </div>
          </DialogTrigger>
          <DialogContent className="bg-slate-900 border-slate-800 text-white max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Add Household Task</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateTask} className="space-y-4 py-2">
              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Task Title</Label>
                <Input
                  required
                  placeholder="Take out recycling & trash"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Description</Label>
                <Textarea
                  placeholder="Put blue bins by driveway on Tuesday night"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Priority</Label>
                  <Select value={priority} onValueChange={(val) => val && setPriority(val as TaskPriority)}>
                    <SelectTrigger className="bg-slate-950 border-slate-800 text-white rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-white">
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Reward Points</Label>
                  <Input
                    type="number"
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    className="bg-slate-950 border-slate-800 text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Due Date</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-slate-300">Assign To Members</Label>
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-800">
                  {members.map((m) => (
                    <label key={m.user_id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <Checkbox
                        checked={selectedAssignees.includes(m.user_id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedAssignees([...selectedAssignees, m.user_id])
                          } else {
                            setSelectedAssignees(selectedAssignees.filter((id) => id !== m.user_id))
                          }
                        }}
                      />
                      <span className="truncate">{m.full_name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold">
                Save Task
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 bg-slate-900/60 p-1.5 rounded-xl w-fit border border-slate-800">
        <button
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            filter === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          All Tasks
        </button>
        <button
          onClick={() => setFilter('mine')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            filter === 'mine' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Assigned to Me
        </button>
        <button
          onClick={() => setFilter('pending')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            filter === 'pending' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Pending Approval
        </button>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <Card className="p-12 text-center bg-slate-900/60 border-slate-800 text-slate-400 rounded-2xl">
            <CheckCircle2 className="h-10 w-10 mx-auto mb-2 text-slate-600" />
            <p className="text-sm font-medium">No tasks found for this filter.</p>
          </Card>
        ) : (
          filteredTasks.map((t) => (
            <Card
              key={t.id}
              className="p-4 bg-slate-900/90 border-slate-800 hover:border-slate-700 transition-all rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-white">{t.title}</h3>
                  <Badge variant="outline" className="text-[10px] capitalize border-indigo-500/40 text-indigo-300">
                    {t.priority}
                  </Badge>
                  {t.points > 0 && (
                    <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-300 gap-1">
                      <Award className="h-3 w-3" /> +{t.points} pts
                    </Badge>
                  )}
                </div>
                {t.description && <p className="text-xs text-slate-400">{t.description}</p>}
                {t.due_date && (
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="h-3 w-3 text-indigo-400" /> Due: {new Date(t.due_date).toLocaleDateString()}
                  </span>
                )}
              </div>

              {/* Status & Actions */}
              <div className="flex items-center gap-3">
                <Badge
                  className={`text-xs capitalize px-2.5 py-1 ${
                    t.status === 'approved'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : t.status === 'completed'
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-indigo-950 text-indigo-300 border border-indigo-800'
                  }`}
                >
                  {t.status}
                </Badge>

                {t.status === 'pending' && (
                  <Button
                    size="sm"
                    onClick={() => handleCompleteTask(t.id)}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs rounded-xl font-bold"
                  >
                    Mark Done
                  </Button>
                )}

                {t.status === 'completed' && (userProfile?.role === 'owner' || userProfile?.role === 'admin') && (
                  <Button
                    size="sm"
                    onClick={() => handleApproveTask(t.id, t.points, t.created_by)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded-xl font-bold gap-1"
                  >
                    <ShieldCheck className="h-4 w-4" /> Approve
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
