'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { useNotificationsInternal } from '@/lib/hooks/useNotifications'

type NotificationsContextValue = ReturnType<typeof useNotificationsInternal>

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

/** Single realtime subscription for the whole app shell. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const value = useNotificationsInternal()
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext)
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationsProvider')
  }
  return ctx
}
