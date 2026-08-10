'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { BottomNav } from '@/components/layout/BottomNav'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Loader2 } from 'lucide-react'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()
  const { setUserProfile, setCurrentHousehold, setMembers } = useHouseholdStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadUserData() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.replace(`/login?redirectTo=${encodeURIComponent(pathname)}`)
          return
        }

        // Load profile
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.id)
          .single()

        if (profile) {
          setUserProfile(profile)

          // Load active household
          if (profile.household_id) {
            const { data: household } = await supabase
              .from('households')
              .select('*')
              .eq('id', profile.household_id)
              .single()

            if (household) {
              setCurrentHousehold(household)
            }

            // Load household members
            const { data: members } = await supabase
              .from('profiles')
              .select('*')
              .eq('household_id', profile.household_id)

            if (members) {
              setMembers(members)
            }
          }
        }
      } catch (err) {
        console.error('Error initializing user data:', err)
      } finally {
        setLoading(false)
      }
    }

    loadUserData()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-900 dark:text-slate-100 transition-colors">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-teal-600 flex items-center justify-center shadow-lg shadow-teal-600/30 animate-pulse">
            <Loader2 className="h-6 w-6 text-white animate-spin" />
          </div>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading Homey...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row transition-colors">
      <Sidebar />
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-24 md:pb-0">
        <Header />
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
      <BottomNav />
    </div>
  )
}
