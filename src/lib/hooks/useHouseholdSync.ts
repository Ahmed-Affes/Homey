'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import type { Household, Profile } from '@/types/database'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

/** Subscribe to realtime profile & membership changes for live household sync */
export function useHouseholdSync() {
  const supabase = createClient()
  const { currentHousehold, setMembers, setCurrentHousehold, setUserProfile } = useHouseholdStore()

  useEffect(() => {
    if (!currentHousehold?.id) return

    const householdId = currentHousehold.id

    async function refreshMembers() {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('household_id', householdId)
        .order('full_name', { ascending: true })
      if (data) setMembers(data)
    }

    const patchMember = (row: Profile) => {
      if (!row?.user_id) return
      const { members, setMembers } = useHouseholdStore.getState()
      const exists = members.some((m) => m.user_id === row.user_id)
      if (!exists) {
        void refreshMembers()
        return
      }
      setMembers(members.map((m) => (m.user_id === row.user_id ? { ...m, ...row } : m)))
    }

    const channel = supabase
      .channel(`household_sync_${householdId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `household_id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Profile>) => {
          patchMember(payload.new as Profile)
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'profiles', filter: `household_id=eq.${householdId}` },
        () => { void refreshMembers() }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'profiles', filter: `household_id=eq.${householdId}` },
        () => { void refreshMembers() }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'household_members', filter: `household_id=eq.${householdId}` },
        () => { refreshMembers() }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'households', filter: `id=eq.${householdId}` },
        (payload: RealtimePostgresChangesPayload<Household>) => {
          setCurrentHousehold(payload.new as NonNullable<typeof currentHousehold>)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentHousehold?.id, setMembers, setCurrentHousehold, supabase])

  // Keep own profile in sync when it changes elsewhere
  useEffect(() => {
    const userId = useHouseholdStore.getState().userProfile?.user_id
    if (!userId) return

    const channel = supabase
      .channel(`profile_sync_${userId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `user_id=eq.${userId}` },
        (payload: RealtimePostgresChangesPayload<Profile>) => {
          setUserProfile(payload.new as NonNullable<ReturnType<typeof useHouseholdStore.getState>['userProfile']>)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [setUserProfile, supabase])
}
