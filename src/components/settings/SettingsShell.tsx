'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { User, Home, Download, Bell, LogOut, FileText, Save } from 'lucide-react'

type SettingsSection = 'profile' | 'household' | 'backups'

const NAV: { id: SettingsSection; label: string; icon: typeof User; desc: string }[] = [
  { id: 'profile', label: 'Profile & security', icon: User, desc: 'Name, avatar, notifications' },
  { id: 'household', label: 'Household', icon: Home, desc: 'Name and invite code' },
  { id: 'backups', label: 'Backups & reports', icon: Download, desc: 'Export and print' },
]

interface SettingsShellProps {
  children: (section: SettingsSection) => React.ReactNode
  onSignOut: () => void
}

export function SettingsShell({ children, onSignOut }: SettingsShellProps) {
  const [section, setSection] = useState<SettingsSection>('profile')

  return (
    <div className="flex flex-col lg:flex-row gap-6 max-w-5xl">
      <nav className="lg:w-56 shrink-0 space-y-1">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={cn(
              'w-full flex items-start gap-3 p-3 rounded-xl text-left transition-all',
              section === item.id
                ? 'bg-indigo-500/10 border border-indigo-500/25'
                : 'hover:bg-secondary/50 border border-transparent'
            )}
          >
            <item.icon className={cn('h-4 w-4 mt-0.5 shrink-0', section === item.id ? 'text-indigo-500' : 'text-muted-foreground')} />
            <div>
              <p className={cn('text-sm font-medium', section === item.id && 'text-indigo-600 dark:text-indigo-400')}>{item.label}</p>
              <p className="text-[10px] text-muted-foreground">{item.desc}</p>
            </div>
          </button>
        ))}
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-3 p-3 rounded-xl text-left text-destructive hover:bg-destructive/10 transition-colors mt-4"
        >
          <LogOut className="h-4 w-4" />
          <span className="text-sm font-medium">Sign out</span>
        </button>
      </nav>

      <div className="flex-1 min-w-0 studio-panel p-5 sm:p-6">
        {children(section)}
      </div>
    </div>
  )
}

export { Bell, Save, FileText, Download }
