'use client'

import { useEffect, useState } from 'react'
import { Award, Check, Users } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import type { Profile, Task } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'

export type TaskRewardAward = { userId: string; points: number }

interface TaskRewardDialogProps {
  task: Task | null
  members: Profile[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (awards: TaskRewardAward[]) => void
  submitting?: boolean
}

export function TaskRewardDialog({
  task,
  members,
  open,
  onOpenChange,
  onConfirm,
  submitting,
}: TaskRewardDialogProps) {
  const { t } = useTranslation()
  const assigneeIds = task?.assignees?.map((a) => a.user_id) ?? []
  const assigneeProfiles = assigneeIds
    .map((id) => members.find((m) => m.user_id === id))
    .filter(Boolean) as Profile[]

  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [pointsMap, setPointsMap] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!open || !task) return
    const nextSelected: Record<string, boolean> = {}
    const nextPoints: Record<string, number> = {}
    for (const id of assigneeIds) {
      nextSelected[id] = true
      nextPoints[id] = task.points
    }
    setSelected(nextSelected)
    setPointsMap(nextPoints)
  }, [open, task, assigneeIds.join(',')])

  if (!task) return null

  const toggle = (userId: string) => {
    setSelected((prev) => ({ ...prev, [userId]: !prev[userId] }))
  }

  const selectAll = () => {
    const next: Record<string, boolean> = {}
    for (const id of assigneeIds) next[id] = true
    setSelected(next)
  }

  const splitEqually = () => {
    const chosen = assigneeIds.filter((id) => selected[id])
    if (!chosen.length) return
    const each = Math.floor(task.points / chosen.length)
    const next: Record<string, number> = { ...pointsMap }
    for (const id of chosen) next[id] = each
    setPointsMap(next)
  }

  const handleConfirm = () => {
    const awards: TaskRewardAward[] = assigneeIds
      .filter((id) => selected[id])
      .map((id) => ({ userId: id, points: Math.max(0, pointsMap[id] ?? 0) }))
      .filter((a) => a.points > 0 || task.points === 0)

    if (task.points > 0 && awards.length === 0) return
    onConfirm(awards)
  }

  const selectedCount = assigneeIds.filter((id) => selected[id]).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500" />
            {t('tasks.rewardTitle')}
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-2">
          {t('tasks.rewardDesc', { title: task.title, total: task.points })}
        </p>

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs rounded-lg" onClick={selectAll}>
            {t('tasks.rewardSelectAll')}
          </Button>
          {task.points > 0 && (
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs rounded-lg" onClick={splitEqually}>
              {t('tasks.rewardSplitEqual')}
            </Button>
          )}
        </div>

        <div className="space-y-2 max-h-[min(50dvh,280px)] overflow-y-auto py-1">
          {assigneeProfiles.map((m) => {
            const isOn = !!selected[m.user_id]
            return (
              <div
                key={m.user_id}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-xl border transition-colors',
                  isOn ? 'border-indigo-500/40 bg-indigo-500/5' : 'border-border/60 bg-secondary/30'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(m.user_id)}
                  className={cn(
                    'h-5 w-5 rounded-md border flex items-center justify-center shrink-0',
                    isOn ? 'bg-indigo-500 border-indigo-500 text-white' : 'border-border'
                  )}
                  aria-label={m.full_name}
                >
                  {isOn && <Check className="h-3 w-3" />}
                </button>
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage src={m.avatar_url || ''} />
                  <AvatarFallback className="bg-indigo-600 text-white text-[10px]">
                    {m.full_name?.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{m.full_name}</p>
                </div>
                {task.points > 0 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Input
                      type="number"
                      min={0}
                      value={pointsMap[m.user_id] ?? 0}
                      disabled={!isOn}
                      onChange={(e) =>
                        setPointsMap((prev) => ({ ...prev, [m.user_id]: Number(e.target.value) || 0 }))
                      }
                      className="h-8 w-16 text-xs text-center"
                    />
                    <span className="text-[10px] text-muted-foreground">pts</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {task.points > 0 && selectedCount === 0 && (
          <p className="text-xs text-rose-500">{t('tasks.rewardPickOne')}</p>
        )}

        <Button
          className="w-full teal-btn-primary h-10 rounded-lg gap-2"
          disabled={submitting || (task.points > 0 && selectedCount === 0)}
          onClick={handleConfirm}
        >
          <Users className="h-4 w-4" />
          {submitting ? t('common.saving') : t('tasks.rewardConfirm')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
