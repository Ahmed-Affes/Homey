'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MemberPicker } from '@/components/ui/MemberPicker'
import { Award } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Profile, TaskProofType } from '@/types/database'

interface TaskCreateFormProps {
  title: string
  onTitleChange: (v: string) => void
  description: string
  onDescriptionChange: (v: string) => void
  priority: 'low' | 'medium' | 'high'
  onPriorityChange: (v: 'low' | 'medium' | 'high') => void
  points: number
  onPointsChange: (v: number) => void
  proofType: TaskProofType
  onProofTypeChange: (v: TaskProofType) => void
  dueDate: string
  onDueDateChange: (v: string) => void
  selectedAssignees: string[]
  onToggleAssignee: (userId: string) => void
  members: Profile[]
  submitting: boolean
  onSubmit: (e: React.FormEvent) => void
}

export function TaskCreateForm({
  title, onTitleChange, description, onDescriptionChange,
  priority, onPriorityChange, points, onPointsChange,
  proofType, onProofTypeChange, dueDate, onDueDateChange,
  selectedAssignees, onToggleAssignee, members, submitting, onSubmit,
}: TaskCreateFormProps) {
  const { t } = useTranslation()

  return (
    <form onSubmit={onSubmit} className="pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
        <div className="sm:col-span-2 space-y-1">
          <Label className="text-xs font-medium">{t('tasks.titleLabel')}</Label>
          <Input required placeholder={t('tasks.titlePlaceholder')} value={title} onChange={(e) => onTitleChange(e.target.value)} className="h-9" />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('tasks.priority')}</Label>
          <Select value={priority} onValueChange={(v) => onPriorityChange(v as 'low' | 'medium' | 'high')}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="low">{t('tasks.priorityLow')}</SelectItem>
              <SelectItem value="medium">{t('tasks.priorityMedium')}</SelectItem>
              <SelectItem value="high">{t('tasks.priorityHigh')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('tasks.points')}</Label>
          <div className="relative">
            <Award className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
            <Input type="number" min={0} value={points} onChange={(e) => onPointsChange(Number(e.target.value))} className="pl-9 h-9" />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('tasks.proofType')}</Label>
          <Select value={proofType} onValueChange={(v) => onProofTypeChange(v as TaskProofType)}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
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

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('tasks.dueDate')}</Label>
          <Input type="date" value={dueDate} onChange={(e) => onDueDateChange(e.target.value)} className="h-9" />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <Label className="text-xs font-medium">{t('tasks.descriptionLabel')}</Label>
          <Textarea placeholder={t('tasks.descriptionPlaceholder')} value={description} onChange={(e) => onDescriptionChange(e.target.value)} className="min-h-[56px] resize-none text-sm" />
        </div>

        {members.length > 0 && (
          <div className="sm:col-span-2 space-y-1">
            <Label className="text-xs font-medium">{t('tasks.assignToRequired')}</Label>
            <MemberPicker members={members} selected={selectedAssignees} onToggle={onToggleAssignee} maxHeight="max-h-20" columns={3} />
            {selectedAssignees.length === 0 && (
              <p className="text-[10px] text-rose-500">{t('tasks.assigneeRequired')}</p>
            )}
          </div>
        )}
      </div>

      <p className="text-[10px] text-muted-foreground mt-2">{t('tasks.multiAssignHint')}</p>

      <Button type="submit" disabled={submitting || selectedAssignees.length === 0} className="w-full teal-btn-primary h-9 rounded-lg mt-3">
        {submitting ? t('common.saving') : t('tasks.addToBoard')}
      </Button>
    </form>
  )
}
