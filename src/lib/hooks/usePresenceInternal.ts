'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import type { Profile } from '@/types/database'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

export type PresenceStatus = 'online' | 'away' | 'offline'

type PresencePayload = {
  user_id: string
  status: PresenceStatus
  online_at: string
}

const ONLINE_GRACE_MS = 90_000
const RECONNECT_BASE_MS = 2_000
const RECONNECT_MAX_MS = 30_000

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

function inferFromLastSeen(lastSeen: string | null): PresenceStatus {
  if (!lastSeen) return 'online'
  const ago = Date.now() - new Date(lastSeen).getTime()
  if (ago < ONLINE_GRACE_MS) return 'away'
  return 'offline'
}

export function usePresenceInternal() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceStatus>>({})
  const [selfStatus, setSelfStatus] = useState<PresenceStatus>('online')

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const profileChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOfflineRef = useRef(false)
  const reconnectAttemptRef = useRef(0)
  const mountedRef = useRef(true)
  const userIdRef = useRef<string | undefined>(userProfile?.user_id)
  const householdIdRef = useRef<string | undefined>(currentHousehold?.id)

  userIdRef.current = userProfile?.user_id
  householdIdRef.current = currentHousehold?.id

  const patchLocalLastSeen = useCallback((userId: string, lastSeen: string | null) => {
    const { members: currentMembers, setMembers } = useHouseholdStore.getState()
    setMembers(
      currentMembers.map((m) => (m.user_id === userId ? { ...m, last_seen_at: lastSeen } : m))
    )
  }, [])

  const syncPresenceState = useCallback((channel: ReturnType<typeof supabase.channel>) => {
    const state = channel.presenceState() as Record<string, PresencePayload[]>
    setPresenceMap(parsePresenceState(state))
  }, [])

  const getStatus = useCallback(
    (userId: string): PresenceStatus => {
      if (userId === userProfile?.user_id && selfStatus !== 'offline') {
        return selfStatus
      }
      const realtime = presenceMap[userId]
      if (realtime === 'online' || realtime === 'away') return realtime
      const member = members.find((m) => m.user_id === userId)
      return inferFromLastSeen(member?.last_seen_at ?? null)
    },
    [presenceMap, selfStatus, userProfile?.user_id, members]
  )

  const getLastSeen = useCallback(
    (userId: string): string | null => {
      const member = members.find((m) => m.user_id === userId)
      return member?.last_seen_at ?? null
    },
    [members]
  )

  const onlineCount = members.filter((m) => {
    const s = getStatus(m.user_id)
    return s === 'online' || s === 'away'
  }).length

  const markLastSeen = useCallback(async () => {
    const userId = userIdRef.current
    if (!userId) return
    const now = new Date().toISOString()
    await supabase.from('profiles').update({ last_seen_at: now }).eq('user_id', userId)
    patchLocalLastSeen(userId, now)
  }, [supabase, patchLocalLastSeen])

  const markOnline = useCallback(async () => {
    const userId = userIdRef.current
    if (!userId) return
    await supabase.from('profiles').update({ last_seen_at: null }).eq('user_id', userId)
    patchLocalLastSeen(userId, null)
  }, [supabase, patchLocalLastSeen])

  const trackPresence = useCallback(async () => {
    const ch = channelRef.current
    const userId = userIdRef.current
    if (!ch || !userId) return
    const next: PresenceStatus = document.visibilityState === 'visible' ? 'online' : 'away'
    setSelfStatus(next)
    isOfflineRef.current = false
    if (next === 'online') {
      await markOnline()
    }
    await ch.track({
      user_id: userId,
      status: next,
      online_at: new Date().toISOString(),
    })
    syncPresenceState(ch)
  }, [syncPresenceState, markOnline])

  const goOffline = useCallback(async () => {
    const ch = channelRef.current
    const userId = userIdRef.current
    if (!ch || !userId || isOfflineRef.current) return
    isOfflineRef.current = true
    setSelfStatus('offline')
    await ch.untrack()
    await markLastSeen()
    syncPresenceState(ch)
  }, [markLastSeen, syncPresenceState])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const householdId = currentHousehold?.id
    const userId = userProfile?.user_id
    if (!householdId || !userId) return

    let disposed = false

    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current)
        reconnectTimerRef.current = null
      }
    }

    const scheduleReconnect = () => {
      if (disposed || !mountedRef.current) return
      clearReconnectTimer()
      const attempt = reconnectAttemptRef.current
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** attempt, RECONNECT_MAX_MS)
      reconnectTimerRef.current = setTimeout(() => {
        reconnectAttemptRef.current += 1
        void setupPresenceChannel()
      }, delay)
    }

    const teardownPresenceChannel = async () => {
      const ch = channelRef.current
      channelRef.current = null
      if (!ch) return
      try {
        await ch.untrack()
      } catch {
        /* channel may already be gone */
      }
      supabase.removeChannel(ch)
    }

    const setupPresenceChannel = async () => {
      if (disposed) return
      await teardownPresenceChannel()

      const channel = supabase.channel(`household_presence_${householdId}`, {
        config: { presence: { key: userId } },
      })

      const onPresenceChange = () => syncPresenceState(channel)

      channel
        .on('presence', { event: 'sync' }, onPresenceChange)
        .on('presence', { event: 'join' }, onPresenceChange)
        .on('presence', { event: 'leave' }, onPresenceChange)
        .subscribe(async (status: string) => {
          if (disposed) return
          if (status === 'SUBSCRIBED') {
            reconnectAttemptRef.current = 0
            isOfflineRef.current = false
            setSelfStatus(document.visibilityState === 'visible' ? 'online' : 'away')
            if (document.visibilityState === 'visible') {
              await markOnline()
            }
            await channel.track({
              user_id: userId,
              status: document.visibilityState === 'visible' ? 'online' : 'away',
              online_at: new Date().toISOString(),
            })
            syncPresenceState(channel)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            scheduleReconnect()
          }
        })

      channelRef.current = channel
    }

    void setupPresenceChannel()

    const profileChannel = supabase
      .channel(`presence_profiles_${householdId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `household_id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Profile>) => {
          const row = payload.new as Profile
          if (!row?.user_id) return
          patchLocalLastSeen(row.user_id, row.last_seen_at ?? null)
        }
      )
      .subscribe()

    profileChannelRef.current = profileChannel

    const presenceHeartbeat = setInterval(() => {
      if (!isOfflineRef.current) void trackPresence()
    }, 20_000)

    const syncInterval = setInterval(() => {
      const ch = channelRef.current
      if (ch) syncPresenceState(ch)
    }, 10_000)

    const dbPollInterval = setInterval(async () => {
      const { data } = await supabase.from('profiles').select('user_id, last_seen_at').eq('household_id', householdId)
      if (data) {
        for (const row of data) {
          patchLocalLastSeen(row.user_id, row.last_seen_at ?? null)
        }
      }
    }, 45_000)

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
        isOfflineRef.current = false
        void trackPresence()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onFocus = () => {
      isOfflineRef.current = false
      void trackPresence()
    }
    window.addEventListener('focus', onFocus)

    const onOnline = () => {
      reconnectAttemptRef.current = 0
      void setupPresenceChannel()
      void trackPresence()
    }
    window.addEventListener('online', onOnline)

    const onPageHide = () => {
      if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
      void goOffline()
    }
    window.addEventListener('pagehide', onPageHide)

    const onPageShow = () => {
      isOfflineRef.current = false
      reconnectAttemptRef.current = 0
      void setupPresenceChannel()
      void trackPresence()
    }
    window.addEventListener('pageshow', onPageShow)

    return () => {
      disposed = true
      clearInterval(presenceHeartbeat)
      clearInterval(syncInterval)
      clearInterval(dbPollInterval)
      clearReconnectTimer()
      if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      void teardownPresenceChannel()
      if (profileChannelRef.current) {
        supabase.removeChannel(profileChannelRef.current)
        profileChannelRef.current = null
      }
    }
  }, [
    currentHousehold?.id,
    userProfile?.user_id,
    supabase,
    syncPresenceState,
    trackPresence,
    goOffline,
    markOnline,
    patchLocalLastSeen,
  ])

  return { getStatus, getLastSeen, onlineCount, presenceMap }
}
