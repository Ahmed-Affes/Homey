'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  CheckSquare,
  Plus,
  Clock,
  Award,
  User,
  Users,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Calendar as CalendarIcon,
  Search,
  Filter,
  Check,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { Task, Profile } from '@/types/database'

export default function TasksPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')

  // Form State
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [points, setPoints] = useState(10)
  const [dueDate, setDueDate] = useState('')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

    fetchTasks()
  }, [currentHousehold])

  async function fetchTasks() {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, assignees:task_assignees(*)')
        .eq('household_id', currentHousehold!.id)
        .order('created_at', { ascending: false })

      if (data) setTasks(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const toggleAssignee = (userId: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !currentHousehold || !userProfile) return
    setSubmitting(true)

    try {
      const { data: task, error: taskErr } = await supabase
        .from('tasks')
        .insert({
          household_id: currentHousehold.id,
          title: title.trim(),
          description: description.trim() || null,
          priority,
          points: Number(points) || 0,
          due_date: dueDate ? new Date(dueDate).toISOString() : null,
          created_by: userProfile.user_id,
          status: 'pending',
        })
        .select()
        .single()

      if (taskErr) throw taskErr

      if (selectedAssignees.length > 0) {
        const assigneeRows = selectedAssignees.map((uId) => ({
          task_id: task.id,
          user_id: uId,
          status: 'pending',
        }))
        await supabase.from('task_assignees').insert(assigneeRows)
      }

      toast.success('Household task created successfully!')
      setTitle('')
      setDescription('')
      setPriority('medium')
      setPoints(10)
      setDueDate('')
      setSelectedAssignees([])
      setIsCreateOpen(false)
      fetchTasks()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create task')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateStatus = async (taskObj: Task, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', taskObj.id)

      if (error) throw error

      if (newStatus === 'approved') {
        // Fetch task assignees to award points to assigned members
        const { data: assignees } = await supabase
          .from('task_assignees')
          .select('user_id')
          .eq('task_id', taskObj.id)

        const recipientUserIds = assignees && assignees.length > 0
          ? assignees.map((a) => a.user_id)
          : [userProfile?.user_id].filter(Boolean) as string[]

        if (recipientUserIds.length > 0 && taskObj.points > 0) {
          const rows = recipientUserIds.map((uId) => ({
            user_id: uId,
            points: taskObj.points,
            reason: `Completed task: ${taskObj.title}`,
          }))

          const { error: ptsErr } = await supabase.from('points_transactions').insert(rows)
          if (ptsErr) {
            console.error('Points transaction error:', ptsErr)
          }

          toast.success(`Task approved! +${taskObj.points} pts awarded!`)
        } else {
          toast.success(`Task approved!`)
        }
      } else {
        toast.success(`Task status updated to ${newStatus.replace('_', ' ')}`)
      }

      fetchTasks()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status')
    }
  }

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesStatus = filterStatus === 'all' || t.status === filterStatus
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="clay-card-indigo p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-300 animate-pulse" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">Household Operations</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">Chores & Tasks</h1>
          <p className="text-slate-300 text-sm font-medium">Assign tasks, track progress, and award family points</p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger>
            <div className="clay-btn-primary px-5 py-3 text-white font-extrabold rounded-2xl flex items-center gap-2 shadow-xl shadow-indigo-600/30 text-sm cursor-pointer">
              <Plus className="h-5 w-5" /> Add New Task
            </div>
          </DialogTrigger>
          <DialogContent className="clay-card bg-slate-900/95 border-slate-800 text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl backdrop-blur-2xl">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-badge">
                  <CheckSquare className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-extrabold text-white">Add Household Task</DialogTitle>
                  <p className="text-xs text-slate-400 font-medium">Create a chore and assign it to family members</p>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleCreateTask} className="space-y-4 pt-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Task Title</Label>
                <Input
                  required
                  placeholder="e.g. Take out recycling & trash"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-indigo-500 font-medium text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Description (Optional)</Label>
                <Textarea
                  placeholder="e.g. Put blue bins by driveway on Tuesday night"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl focus:border-indigo-500 font-medium text-xs sm:text-sm min-h-20"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">Priority</Label>
                  <Select value={priority} onValueChange={(val) => setPriority(val as any)}>
                    <SelectTrigger className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 font-medium">
                      <SelectValue placeholder="Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low Priority</SelectItem>
                      <SelectItem value="medium">Medium Priority</SelectItem>
                      <SelectItem value="high">High Priority</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">Reward Points</Label>
                  <div className="relative">
                    <Award className="absolute left-3.5 top-3.5 h-4 w-4 text-amber-400" />
                    <Input
                      type="number"
                      min={0}
                      value={points}
                      onChange={(e) => setPoints(Number(e.target.value))}
                      className="pl-10 bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-indigo-500 font-extrabold text-amber-400 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Due Date</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-indigo-500 font-medium text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-slate-300 font-bold">Assign To Members</Label>
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1.5 bg-slate-950/60 border border-slate-800 rounded-2xl">
                  {members.map((m) => {
                    const selected = selectedAssignees.includes(m.user_id)
                    return (
                      <div
                        key={m.id}
                        onClick={() => toggleAssignee(m.user_id)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all border ${
                          selected
                            ? 'bg-indigo-600/30 border-indigo-500 text-white font-bold'
                            : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <Avatar className="h-7 w-7 clay-pill shrink-0">
                          <AvatarImage src={m.avatar_url || ''} />
                          <AvatarFallback className="bg-indigo-600 text-white text-[10px] font-bold">
                            {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs truncate">{m.full_name}</span>
                        {selected && <Check className="h-3.5 w-3.5 text-indigo-400 ml-auto shrink-0" />}
                      </div>
                    )
                  })}
                </div>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full h-12 clay-btn-primary text-white font-bold rounded-2xl shadow-xl shadow-indigo-600/30 mt-2"
              >
                {submitting ? 'Saving Task...' : 'Save Household Task'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-slate-900/80 border-slate-800 text-white rounded-2xl focus:border-indigo-500 text-xs sm:text-sm font-medium"
          />
        </div>

        <Tabs value={filterStatus} onValueChange={setFilterStatus} className="w-full sm:w-auto">
          <TabsList className="bg-slate-900/80 border border-slate-800 p-1.5 rounded-2xl flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto text-xs font-bold h-auto">
            <TabsTrigger value="all" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">All</TabsTrigger>
            <TabsTrigger value="pending" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Pending</TabsTrigger>
            <TabsTrigger value="in_progress" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">In Progress</TabsTrigger>
            <TabsTrigger value="completed" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Done</TabsTrigger>
            <TabsTrigger value="approved" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Approved</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Tasks List Cards */}
      {loading ? (
        <div className="text-center py-12 text-slate-400 font-medium">Loading tasks...</div>
      ) : filteredTasks.length === 0 ? (
        <div className="clay-card p-12 text-center text-slate-400 space-y-3">
          <CheckSquare className="h-12 w-12 mx-auto text-slate-600" />
          <h3 className="font-extrabold text-lg text-white">No tasks found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
            There are no tasks matching your filters. Click &quot;Add New Task&quot; above to create one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTasks.map((t) => (
            <Card key={t.id} className="clay-card p-5 border-slate-800 hover:border-indigo-500/40 transition-all space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      className={`clay-badge text-[10px] uppercase px-2.5 py-0.5 font-bold ${
                        t.priority === 'high'
                          ? 'bg-rose-950 text-rose-300 border-rose-500/40'
                          : t.priority === 'medium'
                          ? 'bg-indigo-950 text-indigo-300 border-indigo-500/40'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {t.priority}
                    </Badge>

                    <Badge className="clay-badge text-[10px] capitalize bg-slate-900 text-slate-300 border-slate-700 font-bold">
                      {t.status.replace('_', ' ')}
                    </Badge>
                  </div>

                  <h3 className="font-extrabold text-lg text-white">{t.title}</h3>
                  {t.description && <p className="text-xs text-slate-300 leading-relaxed">{t.description}</p>}
                </div>

                <div className="clay-badge px-3 py-1.5 bg-amber-950/60 border-amber-500/40 text-amber-400 text-xs font-extrabold flex items-center gap-1 shrink-0">
                  <Award className="h-4 w-4" /> +{t.points} pts
                </div>
              </div>

              {/* Footer Meta */}
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {t.due_date && (
                    <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                      <Clock className="h-3.5 w-3.5 text-indigo-400" /> {new Date(t.due_date).toLocaleDateString()}
                    </span>
                  )}
                </div>

                {/* Status Action Buttons */}
                <div className="flex items-center gap-2">
                  {t.status === 'pending' && (
                    <Button
                      size="sm"
                      onClick={() => handleUpdateStatus(t, 'in_progress')}
                      className="h-8 clay-btn-secondary text-xs font-bold px-3"
                    >
                      Start Task
                    </Button>
                  )}

                  {t.status === 'in_progress' && (
                    <Button
                      size="sm"
                      onClick={() => handleUpdateStatus(t, 'completed')}
                      className="h-8 clay-btn-primary text-xs font-bold text-white px-3"
                    >
                      Mark Complete
                    </Button>
                  )}

                  {t.status === 'completed' && (
                    <Button
                      size="sm"
                      onClick={() => handleUpdateStatus(t, 'approved')}
                      className="h-8 bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white px-3 rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Approve & Award
                    </Button>
                  )}

                  {t.status === 'approved' && (
                    <Badge className="clay-badge bg-emerald-950 text-emerald-300 border-emerald-500/40 text-[10px] uppercase font-bold gap-1 px-2.5 py-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Points Awarded
                    </Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
