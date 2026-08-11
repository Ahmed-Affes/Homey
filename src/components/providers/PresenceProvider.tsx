'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { usePresenceInternal, type PresenceStatus } from '@/lib/hooks/usePresenceInternal'

type PresenceContextValue = {
  getStatus: (userId: string) => PresenceStatus
  getLastSeen: (userId: string) => string | null
  onlineCount: number
}

export type { PresenceStatus }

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
