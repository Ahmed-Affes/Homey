'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { usePresenceInternal, type PresenceStatus } from '@/lib/hooks/usePresenceInternal'
import type { PresenceMode } from '@/types/database'

type PresenceContextValue = {
  getStatus: (userId: string) => PresenceStatus
  getActivity: (userId: string) => PresenceStatus
  getMode: (userId: string) => PresenceMode
  getDisplayStatus: (userId: string) => { activity: PresenceStatus; mode: PresenceMode }
  getLastSeen: (userId: string) => string | null
  onlineCount: number
  selfMode: PresenceMode
  setPresenceMode: (mode: PresenceMode) => Promise<void>
  shouldNotify: (userId?: string) => boolean
}

export type { PresenceStatus, PresenceMode }

const PresenceContext = createContext<PresenceContextValue | null>(null)

export function PresenceProvider({ children }: { children: ReactNode }) {
  const value = usePresenceInternal()
  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>
}

export function usePresence() {
  const ctx = useContext(PresenceContext)
  if (!ctx) {
    throw new Error('usePresence must be used within PresenceProvider')
  }
  return ctx
}

/** Safe outside PresenceProvider — returns null when unavailable. */
export function usePresenceOptional() {
  return useContext(PresenceContext)
}
