import { create } from 'zustand'
import { Household, Profile, UserRole } from '@/types/database'
import { sortHouseholdMembers } from '@/lib/household/sortMembers'

interface HouseholdState {
  currentHousehold: Household | null
  userProfile: Profile | null
  members: Profile[]
  unreadCount: number
  setCurrentHousehold: (household: Household | null) => void
  setUserProfile: (profile: Profile | null) => void
  setMembers: (members: Profile[]) => void
  setUnreadCount: (count: number) => void
}

export const useHouseholdStore = create<HouseholdState>((set) => ({
  currentHousehold: null,
  userProfile: null,
  members: [],
  unreadCount: 0,
  setCurrentHousehold: (household) => set({ currentHousehold: household }),
  setUserProfile: (profile) => set({ userProfile: profile }),
  setMembers: (members) => set({ members: sortHouseholdMembers(members) }),
  setUnreadCount: (unreadCount) => set({ unreadCount }),
}))
