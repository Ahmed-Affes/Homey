'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'

export type PresenceStatus = 'online' | 'away' | 'offline'

type PresencePayload = {
  user_id: string
  status: PresenceStatus
  online_at: string
}

function parsePresenceState(state: Record<string, PresencePayload[]>): Record<string, PresenceStatus> {
  const map: Record<string, PresenceStatus> = {}
  for (const key of Object.keys(state)) {
    const entries = state[key]
    const latest = entries?.[entries.length - 1]
    const userId = latest?.user_id || key
    if (userId) {
      const status = latest?.status
      map[userId] = status === 'away' ? 'away' : status === 'offline' ? 'offline' : 'online'
    }
  }
  return map
}

export function usePresenceInternal() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceStatus>>({})
  const [selfStatus, setSelfStatus] = useState<PresenceStatus>('online')
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOfflineRef = useRef(false)

  const syncPresenceState = useCallback((channel: ReturnType<typeof supabase.channel>) => {
    const state = channel.presenceState() as Record<string, PresencePayload[]>
    setPresenceMap(parsePresenceState(state))
  }, [])

  const getStatus = useCallback(
    (userId: string): PresenceStatus => {
      if (userId === userProfile?.user_id) {
        return selfStatus
      }
      return presenceMap[userId] ?? 'offline'
    },
    [presenceMap, selfStatus, userProfile?.user_id]
  )

  const getLastSeen = useCallback(
    (userId: string): string | null => {
      const member = members.find((m) => m.user_id === userId)
      return member?.last_seen_at ?? null
    },
    [members]
  )

  const onlineCount = members.filter((m) => {
    const s = m.user_id === userProfile?.user_id ? selfStatus : presenceMap[m.user_id]
    return s === 'online' || s === 'away'
  }).length

  const patchLocalLastSeen = useCallback((userId: string, lastSeen: string | null) => {
    const { members: currentMembers, setMembers } = useHouseholdStore.getState()
    setMembers(
      currentMembers.map((m) => (m.user_id === userId ? { ...m, last_seen_at: lastSeen } : m))
    )
  }, [])

  const markLastSeen = useCallback(async () => {
    if (!userProfile?.user_id) return
    const now = new Date().toISOString()
    await supabase.from('profiles').update({ last_seen_at: now }).eq('user_id', userProfile.user_id)
    patchLocalLastSeen(userProfile.user_id, now)
  }, [supabase, userProfile?.user_id, patchLocalLastSeen])

  const markOnline = useCallback(async () => {
    if (!userProfile?.user_id) return
    await supabase.from('profiles').update({ last_seen_at: null }).eq('user_id', userProfile.user_id)
    patchLocalLastSeen(userProfile.user_id, null)
  }, [supabase, userProfile?.user_id, patchLocalLastSeen])

  const trackPresence = useCallback(async () => {
    const ch = channelRef.current
    if (!ch || !userProfile?.user_id) return
    const next: PresenceStatus = document.visibilityState === 'visible' ? 'online' : 'away'
    setSelfStatus(next)
    isOfflineRef.current = false
    if (next === 'online') {
      await markOnline()
    }
    await ch.track({
      user_id: userProfile.user_id,
      status: next,
      online_at: new Date().toISOString(),
    })
    syncPresenceState(ch)
  }, [userProfile?.user_id, syncPresenceState, markOnline])

  const goOffline = useCallback(async () => {
    const ch = channelRef.current
    if (!ch || !userProfile?.user_id || isOfflineRef.current) return
    isOfflineRef.current = true
    setSelfStatus('offline')
    await ch.untrack()
    await markLastSeen()
    syncPresenceState(ch)
  }, [userProfile?.user_id, markLastSeen, syncPresenceState])

  useEffect(() => {
    if (!currentHousehold?.id || !userProfile?.user_id) return

    const channel = supabase.channel(`household_presence_${currentHousehold.id}`, {
      config: { presence: { key: userProfile.user_id } },
    })

    const onPresenceChange = () => syncPresenceState(channel)

    channel
      .on('presence', { event: 'sync' }, onPresenceChange)
      .on('presence', { event: 'join' }, onPresenceChange)
      .on('presence', { event: 'leave' }, onPresenceChange)
      .subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          isOfflineRef.current = false
          setSelfStatus(document.visibilityState === 'visible' ? 'online' : 'away')
          if (document.visibilityState === 'visible') {
            await markOnline()
          }
          await channel.track({
            user_id: userProfile.user_id,
            status: document.visibilityState === 'visible' ? 'online' : 'away',
            online_at: new Date().toISOString(),
          })
          syncPresenceState(channel)
        }
      })

    channelRef.current = channel

    const presenceHeartbeat = setInterval(() => {
      if (!isOfflineRef.current) void trackPresence()
    }, 20_000)

    const syncInterval = setInterval(() => {
      syncPresenceState(channel)
    }, 10_000)

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void trackPresence()
        if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
        offlineTimerRef.current = setTimeout(() => {
          void goOffline()
        }, 60_000)
      } else {
        if (offlineTimerRef.current) {
          clearTimeout(offlineTimerRef.current)
          offlineTimerRef.current = null
        }
        void trackPresence()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onPageHide = () => {
      if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
      void goOffline()
    }
    window.addEventListener('pagehide', onPageHide)

    const onPageShow = () => {
      isOfflineRef.current = false
      void trackPresence()
    }
    window.addEventListener('pageshow', onPageShow)

    return () => {
      clearInterval(presenceHeartbeat)
      clearInterval(syncInterval)
      if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      void goOffline()
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [currentHousehold?.id, userProfile?.user_id, supabase, syncPresenceState, trackPresence, goOffline, markOnline])

  return { getStatus, getLastSeen, onlineCount, presenceMap }
}
