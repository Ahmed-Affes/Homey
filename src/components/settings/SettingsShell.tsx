'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { User, Home, Download, Bell, LogOut, FileText, Save } from 'lucide-react'

export type SettingsSection = 'profile' | 'household' | 'backups'

const NAV: { id: SettingsSection; label: string; icon: typeof User }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'household', label: 'Household', icon: Home },
  { id: 'backups', label: 'Backups', icon: Download },
]

interface SettingsShellProps {
  children: (section: SettingsSection) => React.ReactNode
  onSignOut: () => void
}

export function SettingsShell({ children, onSignOut }: SettingsShellProps) {
  const [section, setSection] = useState<SettingsSection>('profile')

  return (
    <div className="max-w-2xl space-y-5">
      {/* Horizontal tabs — sits under page title, not a side rail */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors shrink-0',
              section === item.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-secondary/70 text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      <div className="studio-panel p-5 sm:p-6">
        {children(section)}
      </div>

      <div className="flex items-center justify-between pt-1">
        <p className="text-[11px] text-muted-foreground">Changes save per section when you click Save.</p>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  )
}

export { Bell, Save, FileText, Download }
