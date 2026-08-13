'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { MemberPicker } from '@/components/ui/MemberPicker'
import { EventLocationField } from '@/components/calendar/EventLocationField'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Profile } from '@/types/database'

export const COLOR_OPTIONS = [
  { key: 'indigo', value: '#6366f1' },
  { key: 'violet', value: '#8b5cf6' },
  { key: 'emerald', value: '#10b981' },
  { key: 'cyan', value: '#06b6d4' },
  { key: 'amber', value: '#f59e0b' },
  { key: 'rose', value: '#f43f5e' },
] as const

interface EventFormFieldsProps {
  title: string
  onTitleChange: (v: string) => void
  description: string
  onDescriptionChange: (v: string) => void
  startTime: string
  onStartTimeChange: (v: string) => void
  endTime: string
  onEndTimeChange: (v: string) => void
  location: string
  onLocationChange: (v: string) => void
  color: string
  onColorChange: (v: string) => void
  selectedParticipants: string[]
  onToggleParticipant: (userId: string) => void
  members: Profile[]
  isImportant: boolean
  onIsImportantChange: (v: boolean) => void
  lockImportant?: boolean
  submitting: boolean
  submitLabel: string
  onSubmit: (e: React.FormEvent) => void
}

export function EventFormFields(props: EventFormFieldsProps) {
  const { t } = useTranslation()
  const {
    title, onTitleChange, description, onDescriptionChange,
    startTime, onStartTimeChange, endTime, onEndTimeChange,
    location, onLocationChange, color, onColorChange,
    selectedParticipants, onToggleParticipant, members,
    isImportant, onIsImportantChange, lockImportant,
    submitting, submitLabel, onSubmit,
  } = props

  const endBeforeStart =
    !!startTime &&
    !!endTime &&
    new Date(endTime) <= new Date(startTime)

  return (
    <form onSubmit={onSubmit} className="pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
        <div className="sm:col-span-2 space-y-1">
          <Label className="text-xs font-medium">{t('calendar.eventTitle')}</Label>
          <Input
            required
            placeholder={t('calendar.eventTitlePlaceholder')}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="h-9"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('calendar.start')}</Label>
          <Input required type="datetime-local" value={startTime} onChange={(e) => onStartTimeChange(e.target.value)} className="h-9" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('calendar.end')}</Label>
          <Input type="datetime-local" value={endTime} onChange={(e) => onEndTimeChange(e.target.value)} className="h-9" />
          {endBeforeStart && (
            <p className="text-[11px] text-rose-500">{t('calendar.endBeforeStart')}</p>
          )}
        </div>

        <div className="sm:col-span-2 space-y-1">
          <EventLocationField value={location} onChange={onLocationChange} />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('calendar.color')}</Label>
          <div className="flex items-center gap-1.5 h-9">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => onColorChange(c.value)}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${color === c.value ? 'scale-110 border-foreground' : 'border-transparent hover:scale-105'}`}
                style={{ backgroundColor: c.value }}
                title={t(`calendar.colors.${c.key}`)}
              />
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-medium">{t('calendar.notes')}</Label>
          <Textarea
            placeholder={t('calendar.notesPlaceholder')}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            className="min-h-[72px] resize-none text-sm"
          />
        </div>

        {members.length > 0 && (
          <div className="sm:col-span-2 space-y-1">
            <Label className="text-xs font-medium">{t('calendar.participants')}</Label>
            <MemberPicker
              members={members}
              selected={selectedParticipants}
              onToggle={onToggleParticipant}
              maxHeight="max-h-20"
              columns={3}
            />
          </div>
        )}

        <div className="sm:col-span-2 flex items-start justify-between gap-3 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2.5">
          <div className="min-w-0">
            <Label htmlFor="event-important" className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              {t('calendar.importantEvent')}
            </Label>
            <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">
              {lockImportant ? t('calendar.importantBirthdayLocked') : t('calendar.importantEventHint')}
            </p>
          </div>
          <Switch
            id="event-important"
            checked={isImportant}
            disabled={lockImportant}
            onCheckedChange={onIsImportantChange}
            className="shrink-0 mt-0.5"
          />
        </div>
      </div>

      <Button type="submit" disabled={submitting || endBeforeStart} className="w-full teal-btn-primary h-9 rounded-lg mt-4">
        {submitting ? t('common.saving') : submitLabel}
      </Button>
    </form>
  )
}
