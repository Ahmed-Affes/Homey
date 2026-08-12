'use client'

import { Check } from 'lucide-react'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { cn } from '@/lib/utils'
import type { Profile } from '@/types/database'

interface MemberPickerProps {
  members: Profile[]
  selected: string[]
  onToggle: (userId: string) => void
  maxHeight?: string
  columns?: 2 | 3
}

export function MemberPicker({
  members,
  selected,
  onToggle,
  maxHeight = 'max-h-24',
  columns = 3,
}: MemberPickerProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap gap-1.5 overflow-y-auto p-1.5 rounded-lg bg-secondary/40 border border-border',
        maxHeight
      )}
    >
      {members.map((m) => {
        const isSelected = selected.includes(m.user_id)
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onToggle(m.user_id)}
            className={cn(
              'inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-left text-[11px] transition-all border shrink-0',
              columns === 3 ? 'min-w-[calc(33%-4px)]' : 'min-w-[calc(50%-4px)]',
              isSelected
                ? 'bg-indigo-500/10 border-indigo-500/40 font-medium text-foreground'
                : 'border-transparent hover:bg-secondary text-muted-foreground'
            )}
          >
            <UserAvatar
              userId={m.user_id}
              name={m.full_name}
              src={m.avatar_url}
              className="h-5 w-5"
              fallbackClassName="bg-indigo-600 text-white text-[8px]"
            />
            <span className="truncate max-w-[72px]">{m.full_name?.split(' ')[0]}</span>
            {isSelected && <Check className="h-3 w-3 text-indigo-500 shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}
