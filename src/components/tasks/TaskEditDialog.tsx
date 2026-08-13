'use client'

import { useEffect, useState } from 'react'
import { Award, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Task, TaskProofType, Profile } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'

interface TaskEditDialogProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  onSave: (payload: {
    taskId: string
    title: string
    description: string
    priority: 'low' | 'medium' | 'high'
    points: number
    dueDate: string | null
    proofType: TaskProofType
    assigneeIds: string[]
  }) => Promise<void>
  saving?: boolean
}

export function TaskEditDialog({
  task,
  open,
  onOpenChange,
  members,
  onSave,
  saving,
}: TaskEditDialogProps) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [points, setPoints] = useState(10)
  const [dueDate, setDueDate] = useState('')
  const [proofType, setProofType] = useState<TaskProofType>('none')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  useEffect(() => {
    if (!task || !open) return
    setTitle(task.title)
    setDescription(task.description || '')
    setPriority(task.priority)
    setPoints(task.points)
    setDueDate(task.due_date ? task.due_date.slice(0, 10) : '')
    setProofType((task.proof_type ?? 'none') as TaskProofType)
    setSelectedAssignees(task.assignees?.map((a) => a.user_id) ?? [])
  }, [task, open])

  const toggleAssignee = (uid: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!task || !title.trim() || selectedAssignees.length === 0) return
    await onSave({
      taskId: task.id,
      title: title.trim(),
      description: description.trim(),
      priority,
      points: Number(points) || 0,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      proofType,
      assigneeIds: selectedAssignees,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('tasks.editChore')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t('tasks.titleLabel')}</Label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t('tasks.descriptionLabel')}</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[72px]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">{t('tasks.priority')}</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">{t('tasks.priorityLow')}</SelectItem>
                  <SelectItem value="medium">{t('tasks.priorityMedium')}</SelectItem>
                  <SelectItem value="high">{t('tasks.priorityHigh')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">{t('tasks.points')}</Label>
              <div className="relative">
                <Award className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
                <Input type="number" min={0} value={points} onChange={(e) => setPoints(Number(e.target.value))} className="pl-9" />
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t('tasks.proofType')}</Label>
            <Select value={proofType} onValueChange={(v) => setProofType(v as TaskProofType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t('tasks.proofTypeNone')}</SelectItem>
                <SelectItem value="photo">{t('tasks.proofTypePhoto')}</SelectItem>
                <SelectItem value="file">{t('tasks.proofTypeFile')}</SelectItem>
                <SelectItem value="audio">{t('tasks.proofTypeAudio')}</SelectItem>
                <SelectItem value="media">{t('tasks.proofTypeMedia')}</SelectItem>
                <SelectItem value="text">{t('tasks.proofTypeText')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t('tasks.dueDate')}</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t('tasks.assignToRequired')}</Label>
            <p className="text-[10px] text-muted-foreground">{t('tasks.multiAssignHint')}</p>
            <div className="grid grid-cols-2 gap-2 max-h-28 overflow-y-auto p-1.5 rounded-lg bg-secondary/40 border border-border">
              {members.map((m) => {
                const selected = selectedAssignees.includes(m.user_id)
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleAssignee(m.user_id)}
                    className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs border transition-all ${selected ? 'bg-indigo-500/10 border-indigo-500/40' : 'border-transparent hover:bg-secondary'}`}
                  >
                    <UserAvatar userId={m.user_id} name={m.full_name} src={m.avatar_url} className="h-6 w-6" fallbackClassName="bg-indigo-600 text-white text-[9px]" />
                    <span className="truncate">{m.full_name}</span>
                    {selected && <Check className="h-3 w-3 text-indigo-500 ml-auto" />}
                  </button>
                )
              })}
            </div>
          </div>
          <Button type="submit" disabled={saving || selectedAssignees.length === 0} className="w-full teal-btn-primary h-10 rounded-lg">
            {saving ? t('common.saving') : t('common.update')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
