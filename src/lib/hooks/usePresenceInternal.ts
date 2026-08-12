'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import type { Profile, PresenceMode } from '@/types/database'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

export type PresenceStatus = 'online' | 'away' | 'offline'

type PresencePayload = {
  user_id: string
  status: PresenceStatus
  mode: PresenceMode
  online_at: string
}

const ONLINE_GRACE_MS = 90_000
const RECONNECT_BASE_MS = 2_000
const RECONNECT_MAX_MS = 30_000
const HIDDEN_OFFLINE_MS = 25_000

function parsePresenceState(state: Record<string, PresencePayload[]>): {
  activity: Record<string, PresenceStatus>
  modes: Record<string, PresenceMode>
} {
  const activity: Record<string, PresenceStatus> = {}
  const modes: Record<string, PresenceMode> = {}
  for (const key of Object.keys(state)) {
    const entries = state[key]
    const latest = entries?.[entries.length - 1]
    const userId = latest?.user_id || key
    if (userId) {
      const status = latest?.status
      activity[userId] = status === 'away' ? 'away' : status === 'offline' ? 'offline' : 'online'
      if (latest?.mode) modes[userId] = latest.mode
    }
  }
  return { activity, modes }
}

function inferFromLastSeen(lastSeen: string | null): PresenceStatus {
  if (!lastSeen) return 'online'
  const ago = Date.now() - new Date(lastSeen).getTime()
  if (ago < ONLINE_GRACE_MS) return 'away'
  return 'offline'
}

function resolveSelfActivity(mode: PresenceMode, visible: boolean): PresenceStatus {
  if (mode === 'invisible') return 'offline'
  if (mode === 'away') return 'away'
  return visible ? 'online' : 'away'
}

function beaconOffline() {
  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/api/profile/presence-offline', '')
    }
  } catch {
    /* ignore */
  }
}

export function usePresenceInternal() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members, setUserProfile } = useHouseholdStore()
  const [activityMap, setActivityMap] = useState<Record<string, PresenceStatus>>({})
  const [modeMap, setModeMap] = useState<Record<string, PresenceMode>>({})
  const [selfActivity, setSelfActivity] = useState<PresenceStatus>('online')
  const [selfMode, setSelfMode] = useState<PresenceMode>(userProfile?.presence_mode ?? 'online')

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const profileChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOfflineRef = useRef(false)
  const manualModeRef = useRef<PresenceMode>(userProfile?.presence_mode ?? 'online')
  const reconnectAttemptRef = useRef(0)
  const mountedRef = useRef(true)
  const userIdRef = useRef<string | undefined>(userProfile?.user_id)
  const householdIdRef = useRef<string | undefined>(currentHousehold?.id)

  userIdRef.current = userProfile?.user_id
  householdIdRef.current = currentHousehold?.id
  manualModeRef.current = selfMode

  const patchLocalProfile = useCallback((userId: string, patch: Partial<Profile>) => {
    const { members: currentMembers, setMembers, userProfile: me, setUserProfile: setMe } = useHouseholdStore.getState()
    setMembers(currentMembers.map((m) => (m.user_id === userId ? { ...m, ...patch } : m)))
    if (me?.user_id === userId) setMe(me ? { ...me, ...patch } : me)
  }, [])

  useEffect(() => {
    if (userProfile?.presence_mode) {
      const mode = userProfile.presence_mode === 'sleeping' ? 'online' : userProfile.presence_mode
      setSelfMode(mode)
      manualModeRef.current = mode
      if (userProfile.presence_mode === 'sleeping' && userProfile.user_id) {
        void fetch('/api/profile/presence-mode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'online' }),
        }).catch(() => {})
        patchLocalProfile(userProfile.user_id, { presence_mode: 'online' })
      }
    }
  }, [userProfile?.presence_mode, userProfile?.user_id, patchLocalProfile])

  const syncPresenceState = useCallback((channel: ReturnType<typeof supabase.channel>) => {
    const state = channel.presenceState() as Record<string, PresencePayload[]>
    const { activity, modes } = parsePresenceState(state)
    setActivityMap(activity)
    setModeMap((prev) => ({ ...prev, ...modes }))
  }, [])

  const getMode = useCallback(
    (userId: string): PresenceMode => {
      if (userId === userProfile?.user_id) return selfMode
      const rt = modeMap[userId]
      if (rt) return rt
      const member = members.find((m) => m.user_id === userId)
      return member?.presence_mode ?? 'online'
    },
    [modeMap, selfMode, userProfile?.user_id, members]
  )

  const getActivity = useCallback(
    (userId: string): PresenceStatus => {
      if (userId === userProfile?.user_id) {
        return selfActivity
      }

      const member = members.find((m) => m.user_id === userId)
      const lastSeen = member?.last_seen_at ?? null
      const rt = activityMap[userId]

      // last_seen_at set means user left — don't trust stale realtime "online"
      if (lastSeen) {
        return inferFromLastSeen(lastSeen)
      }
      if (rt === 'online' || rt === 'away') return rt
      return 'offline'
    },
    [activityMap, selfActivity, userProfile?.user_id, members]
  )

  /** Legacy alias — activity only; use getDisplayStatus for UI */
  const getStatus = getActivity

  const getDisplayStatus = useCallback(
    (userId: string): { activity: PresenceStatus; mode: PresenceMode } => {
      const mode = getMode(userId)
      const activity = getActivity(userId)

      if (mode === 'invisible') {
        return { activity: 'offline', mode: 'invisible' }
      }
      if (mode === 'dnd') return { activity, mode: 'dnd' }
      if (mode === 'away') return { activity: 'away', mode: 'away' }
      if (mode === 'sleeping' || activity === 'away') {
        return { activity: 'away', mode: 'online' }
      }
      return { activity, mode: 'online' }
    },
    [getMode, getActivity, userProfile?.user_id]
  )

  const getLastSeen = useCallback(
    (userId: string): string | null => {
      const member = members.find((m) => m.user_id === userId)
      return member?.last_seen_at ?? null
    },
    [members]
  )

  const shouldNotify = useCallback(
    (userId?: string) => {
      const id = userId ?? userProfile?.user_id
      if (!id) return true
      const mode = getMode(id)
      return mode !== 'dnd'
    },
    [getMode, userProfile?.user_id]
  )

  const onlineCount = members.filter((m) => {
    const { activity, mode } = getDisplayStatus(m.user_id)
    if (mode === 'invisible') return false
    return activity === 'online' || activity === 'away' || mode === 'dnd'
  }).length

  const markLastSeen = useCallback(async () => {
    const userId = userIdRef.current
    if (!userId) return
    const now = new Date().toISOString()
    await supabase.from('profiles').update({ last_seen_at: now }).eq('user_id', userId)
    patchLocalProfile(userId, { last_seen_at: now })
  }, [supabase, patchLocalProfile])

  const markOnline = useCallback(async () => {
    const userId = userIdRef.current
    if (!userId) return
    await supabase.from('profiles').update({ last_seen_at: null }).eq('user_id', userId)
    patchLocalProfile(userId, { last_seen_at: null })
  }, [supabase, patchLocalProfile])

  const setPresenceMode = useCallback(
    async (mode: PresenceMode) => {
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current)
        offlineTimerRef.current = null
      }
      setSelfMode(mode)
      manualModeRef.current = mode
      const userId = userIdRef.current
      if (userId) patchLocalProfile(userId, { presence_mode: mode })

      try {
        await fetch('/api/profile/presence-mode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode }),
        })
      } catch {
        /* best effort */
      }

      const ch = channelRef.current
      if (!ch || !userId) return

      const visible = typeof document !== 'undefined' && document.visibilityState === 'visible'

      if (mode === 'invisible') {
        isOfflineRef.current = true
        setSelfActivity('offline')
        await ch.untrack()
        await markLastSeen()
        syncPresenceState(ch)
        return
      }

      isOfflineRef.current = false
      const status = resolveSelfActivity(mode, visible)
      setSelfActivity(status)
      await markOnline()

      await ch.track({
        user_id: userId,
        status,
        mode,
        online_at: new Date().toISOString(),
      })
      syncPresenceState(ch)
    },
    [patchLocalProfile, syncPresenceState, markLastSeen, markOnline]
  )

  const trackPresence = useCallback(async () => {
    const ch = channelRef.current
    const userId = userIdRef.current
    if (!ch || !userId || isOfflineRef.current) return

    const mode = manualModeRef.current
    if (mode === 'invisible') return

    const visible = typeof document !== 'undefined' && document.visibilityState === 'visible'
    const nextActivity = resolveSelfActivity(mode, visible)
    setSelfActivity(nextActivity)
    if (nextActivity === 'online') {
      isOfflineRef.current = false
      await markOnline()
    }

    await ch.track({
      user_id: userId,
      status: nextActivity,
      mode,
      online_at: new Date().toISOString(),
    })
    syncPresenceState(ch)
  }, [syncPresenceState, markOnline])

  const goOffline = useCallback(async () => {
    const ch = channelRef.current
    const userId = userIdRef.current
    if (!ch || !userId || isOfflineRef.current) return
    isOfflineRef.current = true
    setSelfActivity('offline')
    await ch.untrack()
    await markLastSeen()
    syncPresenceState(ch)
  }, [markLastSeen, syncPresenceState])

  const scheduleOffline = useCallback(() => {
    if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
    offlineTimerRef.current = setTimeout(() => void goOffline(), HIDDEN_OFFLINE_MS)
  }, [goOffline])

  const clearOfflineSchedule = useCallback(() => {
    if (offlineTimerRef.current) {
      clearTimeout(offlineTimerRef.current)
      offlineTimerRef.current = null
    }
  }, [])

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
            const visible = document.visibilityState === 'visible'
            const mode = manualModeRef.current
            if (mode === 'invisible') {
              isOfflineRef.current = true
              setSelfActivity('offline')
            } else {
              isOfflineRef.current = false
              const status = resolveSelfActivity(mode, visible)
              setSelfActivity(status)
              if (status === 'online') await markOnline()
              await channel.track({
                user_id: userId,
                status,
                mode,
                online_at: new Date().toISOString(),
              })
            }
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
          patchLocalProfile(row.user_id, {
            last_seen_at: row.last_seen_at ?? null,
            presence_mode: row.presence_mode ?? 'online',
          })
          if (row.presence_mode) {
            setModeMap((prev) => ({ ...prev, [row.user_id]: row.presence_mode! }))
          }
        }
      )
      .subscribe()

    profileChannelRef.current = profileChannel

    const presenceHeartbeat = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (!isOfflineRef.current) void trackPresence()
    }, 20_000)

    const syncInterval = setInterval(() => {
      const ch = channelRef.current
      if (ch) syncPresenceState(ch)
    }, 10_000)

    const dbPollInterval = setInterval(async () => {
      void refreshProfilesFromDb()
    }, 15_000)

    async function refreshProfilesFromDb() {
      const { data } = await supabase
        .from('profiles')
        .select('user_id, last_seen_at, presence_mode')
        .eq('household_id', householdId)
      if (data) {
        for (const row of data) {
          patchLocalProfile(row.user_id, {
            last_seen_at: row.last_seen_at ?? null,
            presence_mode: (row.presence_mode as PresenceMode) ?? 'online',
          })
        }
      }
    }

    void refreshProfilesFromDb()

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void trackPresence()
        scheduleOffline()
      } else {
        clearOfflineSchedule()
        isOfflineRef.current = false
        void trackPresence()
        void refreshProfilesFromDb()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onBlur = () => {
      if (document.visibilityState === 'visible') {
        setSelfActivity('away')
        void trackPresence()
        scheduleOffline()
      }
    }
    window.addEventListener('blur', onBlur)

    const onFocus = () => {
      clearOfflineSchedule()
      isOfflineRef.current = false
      void trackPresence()
      void refreshProfilesFromDb()
    }
    window.addEventListener('focus', onFocus)

    const onOnline = () => {
      reconnectAttemptRef.current = 0
      void setupPresenceChannel()
      void trackPresence()
    }
    window.addEventListener('online', onOnline)

    const onPageHide = () => {
      clearOfflineSchedule()
      beaconOffline()
      void goOffline()
    }
    window.addEventListener('pagehide', onPageHide)

    const onPageShow = () => {
      isOfflineRef.current = false
      reconnectAttemptRef.current = 0
      clearOfflineSchedule()
      void setupPresenceChannel()
      void trackPresence()
      void refreshProfilesFromDb()
    }
    window.addEventListener('pageshow', onPageShow)

    return () => {
      disposed = true
      clearInterval(presenceHeartbeat)
      clearInterval(syncInterval)
      clearInterval(dbPollInterval)
      clearReconnectTimer()
      clearOfflineSchedule()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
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
    patchLocalProfile,
    scheduleOffline,
    clearOfflineSchedule,
  ])

  return {
    getStatus,
    getActivity,
    getMode,
    getDisplayStatus,
    getLastSeen,
    onlineCount,
    presenceMap: activityMap,
    selfMode,
    setPresenceMode,
    shouldNotify,
  }
}
