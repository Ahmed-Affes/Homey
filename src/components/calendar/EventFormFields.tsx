'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Check } from 'lucide-react'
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
  submitting: boolean
  submitLabel: string
  onSubmit: (e: React.FormEvent) => void
}

export function EventFormFields({
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  startTime,
  onStartTimeChange,
  endTime,
  onEndTimeChange,
  location,
  onLocationChange,
  color,
  onColorChange,
  selectedParticipants,
  onToggleParticipant,
  members,
  submitting,
  submitLabel,
  onSubmit,
}: EventFormFieldsProps) {
  const { t } = useTranslation()

  return (
    <form onSubmit={onSubmit} className="space-y-4 pt-2">
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">{t('calendar.eventTitle')}</Label>
        <Input
          required
          placeholder={t('calendar.eventTitlePlaceholder')}
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">{t('calendar.start')}</Label>
          <Input required type="datetime-local" value={startTime} onChange={(e) => onStartTimeChange(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">{t('calendar.end')}</Label>
          <Input type="datetime-local" value={endTime} onChange={(e) => onEndTimeChange(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <EventLocationField value={location} onChange={onLocationChange} />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">{t('calendar.notes')}</Label>
        <Textarea
          placeholder={t('calendar.notesPlaceholder')}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          className="min-h-[72px]"
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">{t('calendar.color')}</Label>
        <div className="flex items-center gap-2">
          {COLOR_OPTIONS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => onColorChange(c.value)}
              className={`h-7 w-7 rounded-full border-2 transition-transform ${color === c.value ? 'scale-110 border-foreground shadow-md' : 'border-transparent hover:scale-105'}`}
              style={{ backgroundColor: c.value }}
              title={t(`calendar.colors.${c.key}`)}
            />
          ))}
        </div>
      </div>
      {members.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">{t('calendar.participants')}</Label>
          <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto p-1.5 rounded-lg bg-secondary/40 border border-border">
            {members.map((m) => {
              const selected = selectedParticipants.includes(m.user_id)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onToggleParticipant(m.user_id)}
                  className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs transition-all border ${selected ? 'bg-indigo-500/10 border-indigo-500/40 font-medium' : 'border-transparent hover:bg-secondary'}`}
                >
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={m.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white text-[9px]">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="truncate">{m.full_name}</span>
                  {selected && <Check className="h-3 w-3 text-indigo-500 ml-auto shrink-0" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <Button type="submit" disabled={submitting} className="w-full teal-btn-primary h-10 rounded-lg">
        {submitting ? t('common.saving') : submitLabel}
      </Button>
    </form>
  )
}
