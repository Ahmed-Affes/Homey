'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { SettingsShell, Bell, Save, FileText, Download } from '@/components/settings/SettingsShell'
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { canManageHousehold, canSelfUpgradeToAdult, getRoleLabel } from '@/lib/roles'

export default function SettingsPage() {
  const router = useRouter()
  const supabase = createClient()
  const { currentHousehold, userProfile, members, setCurrentHousehold, setUserProfile, setMembers } = useHouseholdStore()

  const [fullName, setFullName] = useState(userProfile?.full_name || '')
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || '')
  const [updatingProfile, setUpdatingProfile] = useState(false)

  const [householdName, setHouseholdName] = useState(currentHousehold?.name || '')
  const [updatingHousehold, setUpdatingHousehold] = useState(false)

  const [emailNotifs, setEmailNotifs] = useState(true)
  const [pushNotifs, setPushNotifs] = useState(true)
  const [leavingHousehold, setLeavingHousehold] = useState(false)
  const [upgradingRole, setUpgradingRole] = useState(false)

  const handleLeaveHousehold = async () => {
    if (!confirm('Leave this household? You will need a new invite to rejoin.')) return
    setLeavingHousehold(true)
    try {
      const res = await fetch('/api/household/leave', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to leave')
      setCurrentHousehold(null)
      setMembers([])
      toast.success('You left the household.')
      router.push('/dashboard')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to leave household')
    } finally {
      setLeavingHousehold(false)
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userProfile) return
    setUpdatingProfile(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim(), avatar_url: avatarUrl.trim() || null })
        .eq('user_id', userProfile.user_id)
      if (error) throw error
      setUserProfile({ ...userProfile, full_name: fullName.trim(), avatar_url: avatarUrl.trim() || null })
      toast.success('Profile updated!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile')
    } finally {
      setUpdatingProfile(false)
    }
  }

  const canEditHousehold = canManageHousehold(userProfile?.role)
  const showUpgradeToAdult = canSelfUpgradeToAdult(userProfile?.role)

  const handleUpgradeToAdult = async () => {
    if (!confirm('Upgrade your account from Child/Teen to Adult? You will have standard adult member permissions.')) return
    setUpgradingRole(true)
    try {
      const res = await fetch('/api/profile/upgrade-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'self_upgrade' }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to upgrade')
      if (json.profile) setUserProfile(json.profile)
      if (json.members) setMembers(json.members)
      toast.success('You are now an adult member!')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to upgrade role')
    } finally {
      setUpgradingRole(false)
    }
  }

  const handleUpdateHousehold = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !householdName.trim()) return
    if (!canEditHousehold) {
      toast.error('Only owners or parents/admins can update household settings.')
      return
    }
    setUpdatingHousehold(true)
    try {
      const { error } = await supabase.from('households').update({ name: householdName.trim() }).eq('id', currentHousehold.id)
      if (error) throw error
      setCurrentHousehold({ ...currentHousehold, name: householdName.trim() })
      toast.success('Household name updated!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update household')
    } finally {
      setUpdatingHousehold(false)
    }
  }

  const handleExportDataJSON = () => {
    const dataStr = JSON.stringify({ household: currentHousehold, user: userProfile }, null, 2)
    const blob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `homey_backup_${currentHousehold?.name || 'household'}.json`
    a.click()
    toast.success('JSON backup downloaded!')
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      setCurrentHousehold(null)
      setUserProfile(null)
      toast.success('Signed out')
    } finally {
      window.location.href = '/login'
    }
  }

  return (
    <PageTransition>
      <div className="space-y-5 max-w-[1400px] mx-auto w-full">
        <PageHeader
          title="Settings"
          description="Manage your profile, household, and data."
        />
        <SettingsShell
          onSignOut={handleSignOut}
          userProfile={userProfile}
          currentHousehold={currentHousehold}
          members={members}
        >
          {(section) => {
            if (section === 'profile') {
              return (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold">Profile & security</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">Update your name, avatar, and password.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                      <h3 className="text-sm font-semibold text-foreground">Profile details</h3>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Full name</Label>
                        <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-10" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Avatar URL (optional)</Label>
                        <Input placeholder="https://..." value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className="h-10" />
                      </div>
                      <Button type="submit" disabled={updatingProfile} className="teal-btn-primary gap-2 rounded-lg">
                        <Save className="h-4 w-4" /> {updatingProfile ? 'Saving...' : 'Save profile'}
                      </Button>
                      {showUpgradeToAdult && (
                        <div className="pt-3 mt-1 border-t border-border/60 space-y-2">
                          <p className="text-xs font-medium">Growing up?</p>
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            You are listed as {getRoleLabel('child')}. Upgrade to {getRoleLabel('member')} when you are ready.
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={upgradingRole}
                            onClick={handleUpgradeToAdult}
                            className="gap-2 rounded-lg border-indigo-500/30 text-indigo-600 dark:text-indigo-400"
                          >
                            {upgradingRole ? 'Upgrading...' : 'Upgrade to Adult'}
                          </Button>
                        </div>
                      )}
                    </form>

                    <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
                      <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-foreground">Change password</h3>
                        <p className="text-xs text-muted-foreground">Re-enter your current password to set a new one.</p>
                        <ChangePasswordForm />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border">
                    <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                      <Bell className="h-4 w-4 text-indigo-500" /> Notifications
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                        <div>
                          <p className="text-xs font-medium">Email summaries</p>
                          <p className="text-[10px] text-muted-foreground">Weekly chore digests</p>
                        </div>
                        <Switch checked={emailNotifs} onCheckedChange={setEmailNotifs} />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                        <div>
                          <p className="text-xs font-medium">Push alerts</p>
                          <p className="text-[10px] text-muted-foreground">Instant chore updates</p>
                        </div>
                        <Switch checked={pushNotifs} onCheckedChange={setPushNotifs} />
                      </div>
                    </div>
                  </div>
                </div>
              )
            }
            if (section === 'household') {
              return (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold">Household</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">Manage your household name and invite code.</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                    {canEditHousehold ? (
                      <form onSubmit={handleUpdateHousehold} className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium">Household name</Label>
                          <Input required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} className="h-10" />
                        </div>
                        <Button type="submit" disabled={updatingHousehold} className="teal-btn-primary gap-2 rounded-lg">
                          <Save className="h-4 w-4" /> {updatingHousehold ? 'Saving...' : 'Update name'}
                        </Button>
                      </form>
                    ) : (
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Household name</Label>
                        <Input readOnly value={householdName} className="h-10 bg-secondary/50" />
                        <p className="text-[10px] text-muted-foreground">Only owners or parents/admins can change the household name.</p>
                      </div>
                    )}
                    <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Invite code</Label>
                        <Input readOnly value={currentHousehold?.invite_code || ''} className="font-mono text-indigo-500 h-10" />
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Share this code from the Family page. Only the household owner can regenerate it.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={leavingHousehold}
                        onClick={handleLeaveHousehold}
                        className="gap-2 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                      >
                        <LogOut className="h-4 w-4" /> {leavingHousehold ? 'Leaving...' : 'Leave household'}
                      </Button>
                    </div>
                  </div>
                </div>
              )
            }
            return (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold">Backups & reports</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Export data or print a summary.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-secondary/50 flex flex-col gap-3 h-full">
                    <div>
                      <p className="text-sm font-medium">JSON backup</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Export household and profile data</p>
                    </div>
                    <Button onClick={handleExportDataJSON} className="teal-btn-primary gap-2 mt-auto w-fit">
                      <Download className="h-4 w-4" /> Export
                    </Button>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/50 flex flex-col gap-3 h-full">
                    <div>
                      <p className="text-sm font-medium">Print report</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Printable schedule summary</p>
                    </div>
                    <Button variant="outline" onClick={() => window.print()} className="gap-2 mt-auto w-fit">
                      <FileText className="h-4 w-4" /> Print
                    </Button>
                  </div>
                </div>
              </div>
            )
          }}
        </SettingsShell>
      </div>
    </PageTransition>
  )
}
