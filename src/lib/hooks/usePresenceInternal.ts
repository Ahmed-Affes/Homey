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
    if (latest?.user_id) {
      map[latest.user_id] = latest.status === 'away' ? 'away' : 'online'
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

  const markLastSeen = useCallback(async () => {
    if (!userProfile?.user_id) return
    const now = new Date().toISOString()
    await supabase.from('profiles').update({ last_seen_at: now }).eq('user_id', userProfile.user_id)
    const { members: currentMembers, setMembers } = useHouseholdStore.getState()
    setMembers(
      currentMembers.map((m) => (m.user_id === userProfile.user_id ? { ...m, last_seen_at: now } : m))
    )
  }, [supabase, userProfile?.user_id])

  const trackPresence = useCallback(async () => {
    const ch = channelRef.current
    if (!ch || !userProfile?.user_id) return
    const next: PresenceStatus = document.visibilityState === 'visible' ? 'online' : 'away'
    setSelfStatus(next)
    await ch.track({
      user_id: userProfile.user_id,
      status: next,
      online_at: new Date().toISOString(),
    })
  }, [userProfile?.user_id])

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
          setSelfStatus('online')
          await channel.track({
            user_id: userProfile.user_id,
            status: 'online',
            online_at: new Date().toISOString(),
          })
          syncPresenceState(channel)
        }
      })

    channelRef.current = channel

    const presenceHeartbeat = setInterval(() => {
      void trackPresence()
    }, 25_000)

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setSelfStatus('offline')
        void channel.untrack()
        void markLastSeen()
      } else {
        void trackPresence()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onPageHide = () => {
      setSelfStatus('offline')
      void channel.untrack()
      void markLastSeen()
    }
    window.addEventListener('pagehide', onPageHide)

    return () => {
      clearInterval(presenceHeartbeat)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      void channel.untrack()
      void markLastSeen()
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [currentHousehold?.id, userProfile?.user_id, supabase, syncPresenceState, trackPresence, markLastSeen])

  return { getStatus, getLastSeen, onlineCount, presenceMap }
}
