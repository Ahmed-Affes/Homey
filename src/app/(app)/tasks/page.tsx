'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  CheckSquare,
  Plus,
  Clock,
  Award,
  Users,
  CheckCircle2,
  Sparkles,
  Search,
  Check,
  ShieldCheck,
} from 'lucide-react'
import { Task } from '@/types/database'

export default function TasksPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [showAll, setShowAll] = useState(false)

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

      if (task && selectedAssignees.length > 0) {
        const assigneeRows = selectedAssignees.map((uId) => ({
          task_id: task.id,
          user_id: uId,
        }))
        await supabase.from('task_assignees').insert(assigneeRows)
      }

      toast.success('Task created successfully!')
      setTitle('')
      setDescription('')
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

  // Max 4 view cap
  const displayedTasks = showAll ? filteredTasks : filteredTasks.slice(0, 4)

  // Summary Metrics
  const totalTasks = tasks.length
  const pendingCount = tasks.filter((t) => t.status === 'pending').length
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length
  const approvedCount = tasks.filter((t) => t.status === 'approved' || t.status === 'completed').length

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Studio Header Banner (Vibrant Light Mode & Dark Mode with pure Teal accents) */}
      <div className="studio-panel ambient-glow-bg p-6 md:p-8 border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-white shadow-xl rounded-3xl relative overflow-hidden bg-white/80 dark:bg-slate-900/80">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-teal-600 dark:text-teal-400 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-widest text-teal-600 dark:text-teal-400">
                HOUSEHOLD OPERATIONS
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">Chores & Tasks</h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm font-medium">
              Assign chores, track completion status, and award points
            </p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger>
              <div className="teal-btn-primary px-6 py-3 text-white font-black text-xs md:text-sm cursor-pointer rounded-2xl flex items-center gap-2 shadow-xl hover:scale-[1.02] transition-transform">
                <Plus className="h-5 w-5" /> Add New Task
              </div>
            </DialogTrigger>
            <DialogContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-lg rounded-3xl p-6 shadow-2xl">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                    <CheckSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">Add Household Task</DialogTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Create a chore and assign it to family members</p>
                  </div>
                </div>
              </DialogHeader>

              <form onSubmit={handleCreateTask} className="space-y-4 pt-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Task Title</Label>
                  <Input
                    required
                    placeholder="e.g. Take out recycling & trash"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Description (Optional)</Label>
                  <Textarea
                    placeholder="e.g. Put blue bins by driveway on Tuesday night"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl font-medium text-xs sm:text-sm min-h-20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Priority</Label>
                    <Select value={priority} onValueChange={(val) => setPriority(val as any)}>
                      <SelectTrigger className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium">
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
                    <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Reward Points</Label>
                    <div className="relative">
                      <Award className="absolute left-3.5 top-3.5 h-4 w-4 text-amber-500" />
                      <Input
                        type="number"
                        min={0}
                        value={points}
                        onChange={(e) => setPoints(Number(e.target.value))}
                        className="pl-10 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-extrabold text-amber-500 text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Due Date</Label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 font-medium text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Assign To Members</Label>
                  <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {members.map((m) => {
                      const selected = selectedAssignees.includes(m.user_id)
                      return (
                        <div
                          key={m.id}
                          onClick={() => toggleAssignee(m.user_id)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all border ${
                            selected
                              ? 'bg-teal-100 dark:bg-teal-950 border-teal-500 text-teal-900 dark:text-white font-bold'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={m.avatar_url || ''} />
                            <AvatarFallback className="bg-teal-600 text-white text-[10px] font-bold">
                              {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs truncate">{m.full_name}</span>
                          {selected && <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 ml-auto shrink-0" />}
                        </div>
                      )
                    })}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 teal-btn-primary text-white font-extrabold rounded-2xl shadow-lg mt-2"
                >
                  {submitting ? 'Saving Task...' : 'Save Household Task'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* 4 Metric Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-transparent border border-teal-500/30 text-slate-900 dark:text-white shadow-md space-y-1">
          <span className="text-[11px] font-black text-teal-600 dark:text-teal-400 uppercase tracking-wider block">TOTAL TASKS</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{totalTasks}</div>
          <span className="text-[10px] text-teal-700 dark:text-teal-300 font-medium block">In database</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">PENDING</span>
          <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">{pendingCount}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Not started yet</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">IN PROGRESS</span>
          <div className="text-3xl font-black text-teal-600 dark:text-teal-400 font-mono">{inProgressCount}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Currently active</span>
        </div>

        <div className="studio-panel studio-panel-hover p-5 space-y-1">
          <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">COMPLETED</span>
          <div className="text-3xl font-black text-emerald-500 font-mono">{approvedCount}</div>
          <span className="text-[10px] text-slate-400 font-medium block">Done & points awarded</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl focus:border-teal-500 text-xs sm:text-sm font-medium shadow-sm"
          />
        </div>

        <Tabs value={filterStatus} onValueChange={setFilterStatus} className="w-full sm:w-auto">
          <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl flex flex-wrap sm:flex-nowrap items-center gap-1.5 w-full sm:w-auto text-xs font-bold h-auto shadow-sm">
            <TabsTrigger value="all" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white font-extrabold">All</TabsTrigger>
            <TabsTrigger value="pending" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white font-extrabold">Pending</TabsTrigger>
            <TabsTrigger value="in_progress" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white font-extrabold">In Progress</TabsTrigger>
            <TabsTrigger value="completed" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white font-extrabold">Done</TabsTrigger>
            <TabsTrigger value="approved" className="rounded-xl px-3.5 py-2 data-[state=active]:bg-teal-600 data-[state=active]:text-white font-extrabold">Approved</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Tasks List Cards (Max 4 Shown Default) */}
      {loading ? (
        <div className="text-center py-16 text-slate-500 font-medium">Loading tasks...</div>
      ) : filteredTasks.length === 0 ? (
        <div className="studio-panel p-12 text-center text-slate-500 space-y-3">
          <CheckSquare className="h-12 w-12 mx-auto text-slate-400 dark:text-slate-600" />
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">No tasks found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto font-medium">
            There are no tasks matching your filters. Click &quot;Add New Task&quot; above to create one.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedTasks.map((t) => (
              <Card key={t.id} className="studio-panel studio-panel-hover p-5 border-slate-200/80 dark:border-slate-800/80 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        className={`text-[10px] uppercase px-2.5 py-0.5 font-black ${
                          t.priority === 'high'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                            : 'teal-badge'
                        }`}
                      >
                        {t.priority}
                      </Badge>

                      <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-[10px] capitalize font-black">
                        {t.status.replace('_', ' ')}
                      </Badge>
                    </div>

                    <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{t.title}</h3>
                    {t.description && <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{t.description}</p>}
                  </div>

                  <div className="bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-800 px-3 py-1.5 text-xs font-black flex items-center gap-1 shrink-0 rounded-2xl">
                    <Award className="h-4 w-4" /> +{t.points} pts
                  </div>
                </div>

                {/* Footer Meta */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {t.due_date && (
                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5 text-teal-500" /> {new Date(t.due_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* Status Action Buttons */}
                  <div className="flex items-center gap-2">
                    {t.status === 'pending' && (
                      <Button
                        size="sm"
                        onClick={() => handleUpdateStatus(t, 'in_progress')}
                        className="h-8 border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold px-3 rounded-xl"
                      >
                        Start Task
                      </Button>
                    )}

                    {t.status === 'in_progress' && (
                      <Button
                        size="sm"
                        onClick={() => handleUpdateStatus(t, 'completed')}
                        className="h-8 teal-btn-primary text-xs font-bold text-white px-3 rounded-xl"
                      >
                        Mark Complete
                      </Button>
                    )}

                    {t.status === 'completed' && (
                      <Button
                        size="sm"
                        onClick={() => handleUpdateStatus(t, 'approved')}
                        className="h-8 bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white px-3 rounded-xl shadow-md flex items-center gap-1"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Approve & Award
                      </Button>
                    )}

                    {t.status === 'approved' && (
                      <Badge className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-[10px] uppercase font-bold gap-1 px-2.5 py-1 rounded-lg">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Points Awarded
                      </Badge>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* View All Toggle Button */}
          {filteredTasks.length > 4 && (
            <div className="text-center pt-2">
              <Button
                onClick={() => setShowAll((prev) => !prev)}
                variant="outline"
                className="border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 hover:text-slate-900 font-bold rounded-2xl px-6 py-2 text-xs"
              >
                {showAll ? 'Show Less (Max 4)' : `View All Tasks (${filteredTasks.length})`}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
