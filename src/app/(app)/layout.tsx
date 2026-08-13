'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { BottomNav } from '@/components/layout/BottomNav'
import { cn } from '@/lib/utils'
import { useHouseholdSync } from '@/lib/hooks/useHouseholdSync'
import { NotificationsProvider } from '@/components/providers/NotificationsProvider'
import { useNotifications } from '@/components/providers/NotificationsProvider'
import { PresenceProvider } from '@/components/providers/PresenceProvider'
import { PushRegistration } from '@/components/notifications/PushRegistration'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { motion } from 'framer-motion'
import { useTranslation } from '@/components/providers/I18nProvider'
import { AmbientBackground } from '@/components/design/AmbientBackground'
import { ProfileCompletionDialog } from '@/components/profile/ProfileCompletionDialog'
import { ImportantEventAlert } from '@/components/calendar/ImportantEventAlert'
import { needsProfileSetup } from '@/lib/profileSetup'
import type { Profile } from '@/types/database'

function LoadingScreen() {
  const { t } = useTranslation()
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-4"
      >
        <div className="relative h-12 w-12">
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 animate-pulse" />
          <div className="absolute inset-0 rounded-xl border-2 border-transparent border-t-white/40 animate-spin" />
        </div>
        <p className="text-sm text-muted-foreground font-medium">{t('common.loading')}</p>
      </motion.div>
    </div>
  )
}

function AppShell({ children }: { children: React.ReactNode }) {
  useHouseholdSync()
  const notifications = useNotifications()
  const pathname = usePathname()
  const isChat = pathname === '/chat'

  return (
    <div className={cn(
      'bg-background text-foreground flex flex-col md:flex-row relative',
      isChat ? 'h-svh overflow-hidden' : 'min-h-screen'
    )}>
      <PushRegistration />
      <ImportantEventAlert />
      <AmbientBackground />
      <Sidebar />
      <div className={cn(
        'flex-1 md:pl-[272px] flex flex-col min-w-0 relative',
        isChat ? 'h-svh overflow-hidden pb-0' : 'min-h-screen overflow-x-hidden pb-nav-safe md:pb-0'
      )}>
        <Header notifications={notifications} />
        <main className={cn(
          'flex-1 min-w-0 min-h-0',
          isChat
            ? 'px-2 pt-2 pb-0 md:p-4 max-w-none overflow-hidden flex flex-col bg-background'
            : 'p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto overflow-x-hidden'
        )}>
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()
  const { setUserProfile, setCurrentHousehold, setMembers } = useHouseholdStore()
  const [loading, setLoading] = useState(true)
  const [profileForSetup, setProfileForSetup] = useState<Profile | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    async function loadUserData() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.replace(`/login?redirectTo=${encodeURIComponent(pathname)}`)
          return
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()

        const needsRole =
          !profile ||
          (profile.role_setup_complete !== true && user.user_metadata?.role_setup_complete !== true)

        if (needsRole) {
          router.replace(`/onboarding/role?next=${encodeURIComponent(pathname)}`)
          return
        }

        setUserProfile(profile)

        if (needsProfileSetup(profile)) {
          setProfileForSetup(profile)
          return
        }

        if (profile.household_id) {
          const { data: household } = await supabase
            .from('households')
            .select('*')
            .eq('id', profile.household_id)
            .single()

          if (household) setCurrentHousehold(household)

          const { data: members } = await supabase
            .from('profiles')
            .select('*')
            .eq('household_id', profile.household_id)
            .order('full_name', { ascending: true })

          if (members) setMembers(members)
        }
      } catch (err) {
        console.error('Error initializing user data:', err)
      } finally {
        setLoading(false)
      }
    }

    loadUserData()
  }, [reloadKey])

  if (loading) return <LoadingScreen />

  if (profileForSetup) {
    return (
      <ProfileCompletionDialog
        profile={profileForSetup}
        onComplete={() => {
          setProfileForSetup(null)
          setLoading(true)
          setReloadKey((k) => k + 1)
        }}
      />
    )
  }

  return (
    <NotificationsProvider>
      <PresenceProvider>
        <AppShell>{children}</AppShell>
      </PresenceProvider>
    </NotificationsProvider>
  )
}
