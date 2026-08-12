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
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const statusRef = useRef<PresenceStatus>('online')

  const getStatus = useCallback(
    (userId: string): PresenceStatus => {
      if (userId === userProfile?.user_id) {
        return statusRef.current
      }
      return presenceMap[userId] ?? 'offline'
    },
    [presenceMap, userProfile?.user_id]
  )

  const getLastSeen = useCallback(
    (userId: string): string | null => {
      const member = members.find((m) => m.user_id === userId)
      return member?.last_seen_at ?? null
    },
    [members]
  )

  const onlineCount = members.filter((m) => getStatus(m.user_id) === 'online').length

  const touchLastSeen = useCallback(async () => {
    if (!userProfile?.user_id) return
    const now = new Date().toISOString()
    await supabase
      .from('profiles')
      .update({ last_seen_at: now })
      .eq('user_id', userProfile.user_id)
    const { members, setMembers } = useHouseholdStore.getState()
    setMembers(
      members.map((m) => (m.user_id === userProfile.user_id ? { ...m, last_seen_at: now } : m))
    )
  }, [supabase, userProfile?.user_id])

  const trackPresence = useCallback(async () => {
    const ch = channelRef.current
    if (!ch || !userProfile?.user_id) return
    statusRef.current = document.visibilityState === 'visible' ? 'online' : 'away'
    await ch.track({
      user_id: userProfile.user_id,
      status: statusRef.current,
      online_at: new Date().toISOString(),
    })
  }, [userProfile?.user_id])

  useEffect(() => {
    if (!currentHousehold?.id || !userProfile?.user_id) return

    const channel = supabase.channel(`household_presence_${currentHousehold.id}`, {
      config: { presence: { key: userProfile.user_id } },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState() as Record<string, PresencePayload[]>
        setPresenceMap(parsePresenceState(state))
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: userProfile.user_id,
            status: 'online',
            online_at: new Date().toISOString(),
          })
        }
      })

    channelRef.current = channel
    void touchLastSeen()

    const heartbeat = setInterval(() => {
      void touchLastSeen()
      void trackPresence()
    }, 30_000)

    const onVisibility = () => {
      void trackPresence()
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onUnload = () => {
      void channel.untrack()
    }
    window.addEventListener('beforeunload', onUnload)

    return () => {
      clearInterval(heartbeat)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('beforeunload', onUnload)
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [currentHousehold?.id, userProfile?.user_id, supabase, touchLastSeen, trackPresence])

  return { getStatus, getLastSeen, onlineCount, presenceMap }
}
