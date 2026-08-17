'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'
import { PageTransition } from '@/components/design/motion'
import { PageHeader } from '@/components/design/cards'
import { SettingsShell, Bell, Save, FileText, Download, Shield } from '@/components/settings/SettingsShell'
import { PresenceStatusPicker } from '@/components/layout/PresenceStatusPicker'
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { canManageHousehold, canSelfUpgradeToAdult } from '@/lib/roles'
import type { ProfileGender } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { AppRatingPanel } from '@/components/settings/AppRatingPanel'
import {
  subscribeToPush,
  unsubscribeFromPush,
  isPushSubscribed,
  getPushSupportDetailed,
  sendTestPush,
  syncPushRegistration,
  getNotificationPermission,
  isDocumentVisible,
} from '@/lib/notifications/push-client'

export default function SettingsPage() {
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()
  const { currentHousehold, userProfile, members, setCurrentHousehold, setUserProfile, setMembers } = useHouseholdStore()

  const [fullName, setFullName] = useState(userProfile?.full_name || '')
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || '')
  const [gender, setGender] = useState<ProfileGender | ''>(userProfile?.gender || '')
  const [birthday, setBirthday] = useState(userProfile?.birthday ?? '')
  const [updatingProfile, setUpdatingProfile] = useState(false)

  const [householdName, setHouseholdName] = useState(currentHousehold?.name || '')
  const [updatingHousehold, setUpdatingHousehold] = useState(false)

  const [emailNotifs, setEmailNotifs] = useState(true)
  const [pushNotifs, setPushNotifs] = useState(false)
  const [pushLoading, setPushLoading] = useState(false)
  const [pushSyncing, setPushSyncing] = useState(true)
  const [pushSupport, setPushSupport] = useState<Awaited<ReturnType<typeof getPushSupportDetailed>>>({ supported: false })
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default')

  useEffect(() => {
    if (!userProfile) return
    setFullName(userProfile.full_name || '')
    setAvatarUrl(userProfile.avatar_url || '')
    setGender(userProfile.gender || '')
    setBirthday(userProfile.birthday ?? '')
  }, [userProfile?.user_id, userProfile?.full_name, userProfile?.avatar_url, userProfile?.gender, userProfile?.birthday])

  useEffect(() => {
    void (async () => {
      setPushSupport(await getPushSupportDetailed())
      setPushPermission(getNotificationPermission())
    })()

    async function loadPushState() {
      setPushSyncing(true)
      try {
        const subscribed = await isPushSubscribed()
        setPushNotifs(subscribed)
        if (subscribed && getNotificationPermission() === 'granted') {
          await syncPushRegistration()
        }
      } finally {
        setPushSyncing(false)
      }
    }
    void loadPushState()
  }, [userProfile?.user_id])
  const [leavingHousehold, setLeavingHousehold] = useState(false)
  const [upgradingRole, setUpgradingRole] = useState(false)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [showUpgradeConfirm, setShowUpgradeConfirm] = useState(false)

  const confirmLeaveHousehold = async () => {
    setLeavingHousehold(true)
    try {
      const res = await fetch('/api/household/leave', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to leave')
      setCurrentHousehold(null)
      setMembers([])
      toast.success(t('settings.leftHousehold'))
      setShowLeaveConfirm(false)
      router.push('/dashboard')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('settings.failedLeave'))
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
        .update({
          full_name: fullName.trim(),
          avatar_url: avatarUrl.trim() || null,
          gender: gender || null,
          birthday: birthday || null,
        })
        .eq('user_id', userProfile.user_id)
      if (error) throw error
      setUserProfile({
        ...userProfile,
        full_name: fullName.trim(),
        avatar_url: avatarUrl.trim() || null,
        gender: gender || null,
        birthday: birthday || null,
      })
      if (birthday && currentHousehold?.id) {
        void fetch('/api/calendar/sync-birthdays', { method: 'POST' })
      }
      toast.success(t('settings.profileUpdated'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('settings.failedProfile'))
    } finally {
      setUpdatingProfile(false)
    }
  }

  const canEditHousehold = canManageHousehold(userProfile?.role)
  const showUpgradeToAdult = canSelfUpgradeToAdult(userProfile?.role)

  const confirmUpgradeToAdult = async () => {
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
      toast.success(t('settings.nowAdult'))
      setShowUpgradeConfirm(false)
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('settings.failedUpgradeRole'))
    } finally {
      setUpgradingRole(false)
    }
  }

  const handleUpdateHousehold = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !householdName.trim()) return
    if (!canEditHousehold) {
      toast.error(t('settings.onlyAdminSettings'))
      return
    }
    setUpdatingHousehold(true)
    try {
      const { error } = await supabase.from('households').update({ name: householdName.trim() }).eq('id', currentHousehold.id)
      if (error) throw error
      setCurrentHousehold({ ...currentHousehold, name: householdName.trim() })
      toast.success(t('settings.householdUpdated'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('settings.failedHousehold'))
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
    toast.success(t('settings.backupDownloaded'))
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      setCurrentHousehold(null)
      setUserProfile(null)
      toast.success(t('menu.signedOut'))
    } finally {
      window.location.href = '/login'
    }
  }

  return (
    <PageTransition>
      <div className="space-y-5 max-w-[1400px] mx-auto w-full">
        <PageHeader
          title={t('settings.title')}
          description={t('settings.description')}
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
                    <h2 className="text-lg font-semibold">{t('settings.profile')}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{t('settings.profileDesc')}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                      <h3 className="text-sm font-semibold text-foreground">{t('settings.profileDetails')}</h3>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">{t('settings.fullName')}</Label>
                        <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-10" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">{t('settings.avatarUrl')}</Label>
                        <Input placeholder="https://..." value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className="h-10" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">{t('settings.birthday')}</Label>
                        <Input
                          type="date"
                          value={birthday}
                          max={new Date().toISOString().slice(0, 10)}
                          onChange={(e) => setBirthday(e.target.value)}
                          className="h-10"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">{t('settings.gender')}</Label>
                        <Select
                          value={gender || 'prefer_not'}
                          onValueChange={(v) => setGender(v === 'prefer_not' ? '' : (v as ProfileGender))}
                        >
                          <SelectTrigger className="h-10 w-full rounded-lg border-input bg-background">
                            <SelectValue placeholder={t('settings.genderPreferNot')} />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-border bg-popover">
                            <SelectItem value="prefer_not">{t('settings.genderPreferNot')}</SelectItem>
                            <SelectItem value="female">{t('settings.genderFemale')}</SelectItem>
                            <SelectItem value="male">{t('settings.genderMale')}</SelectItem>
                            <SelectItem value="other">{t('settings.genderOther')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button type="submit" disabled={updatingProfile} className="teal-btn-primary gap-2 rounded-lg">
                        <Save className="h-4 w-4" /> {updatingProfile ? t('common.saving') : t('settings.saveProfile')}
                      </Button>
                      {showUpgradeToAdult && (
                        <div className="pt-3 mt-1 border-t border-border/60 space-y-2">
                          <p className="text-xs font-medium">{t('settings.growingUp')}</p>
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            {t('settings.growingUpDesc')}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={upgradingRole}
                            onClick={() => setShowUpgradeConfirm(true)}
                            className="gap-2 rounded-lg border-indigo-500/30 text-indigo-600 dark:text-indigo-400"
                          >
                            {upgradingRole ? t('settings.upgrading') : t('settings.upgradeToAdult')}
                          </Button>
                        </div>
                      )}
                    </form>

                    <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
                      <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-foreground">{t('settings.changePassword')}</h3>
                        <p className="text-xs text-muted-foreground">{t('settings.changePasswordDesc')}</p>
                        <ChangePasswordForm />
                      </div>
                    </div>
                  </div>

                  <AppRatingPanel />

                  <div className="pt-4 border-t border-border/60">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 p-3 rounded-xl bg-secondary/30 border border-border/50">
                      <div>
                        <p className="text-sm font-semibold flex items-center gap-2">
                          <Shield className="h-4 w-4 text-indigo-500" /> {t('presence.setStatus')}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{t('settings.presenceDesc')}</p>
                      </div>
                      <PresenceStatusPicker />
                    </div>

                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <Bell className="h-4 w-4 text-indigo-500" /> {t('settings.notificationsSection')}
                      </h3>
                      <LanguageSwitcher compact />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                        <div className="min-w-0 pr-3">
                          <p className="text-xs font-medium">{t('settings.pushAlerts')}</p>
                          <p className="text-[10px] text-muted-foreground">{t('settings.pushAlertsDesc')}</p>
                          <p className="text-[10px] text-muted-foreground mt-1">{t('settings.pushOsHint')}</p>
                          {!pushSupport.supported && pushSupport.reason === 'ios-not-installed' ? (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">{t('settings.pushIosHint')}</p>
                          ) : null}
                          {!pushSupport.supported && pushSupport.reason === 'no-vapid' ? (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">{t('settings.pushVapidMissing')}</p>
                          ) : null}
                          {!pushSupport.supported && pushSupport.reason === 'browser-blocked' ? (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                              {pushSupport.browserHint || t('settings.pushBraveBlocked')}
                            </p>
                          ) : null}
                          {pushPermission === 'denied' ? (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">{t('settings.pushDenied')}</p>
                          ) : null}
                          {pushSyncing ? (
                            <p className="text-[10px] text-muted-foreground mt-1">{t('settings.pushChecking')}</p>
                          ) : pushNotifs ? (
                            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">{t('settings.pushActiveOnDevice')}</p>
                          ) : null}
                        </div>
                        <Switch
                          checked={pushNotifs}
                          disabled={pushLoading || pushSyncing || !pushSupport.supported}
                          onCheckedChange={async (checked) => {
                            setPushLoading(true)
                            try {
                              if (checked) {
                                const result = await subscribeToPush()
                                setPushPermission(getNotificationPermission())
                                setPushSupport(await getPushSupportDetailed())
                                if (result.ok) {
                                  setPushNotifs(true)
                                  toast.success(t('settings.pushEnabled'))
                                  if (userProfile) setUserProfile({ ...userProfile, push_enabled: true })
                                } else if (result.reason === 'denied') {
                                  toast.error(t('settings.pushDenied'))
                                } else if (result.reason === 'ios-not-installed') {
                                  toast.error(t('settings.pushIosHint'))
                                } else if (result.reason === 'no-vapid') {
                                  toast.error(t('settings.pushVapidMissing'))
                                } else if (result.reason === 'browser-blocked') {
                                  toast.error(result.message || t('settings.pushBraveBlocked'))
                                } else {
                                  toast.error(result.message || t('settings.pushFailed'))
                                }
                              } else {
                                const ok = await unsubscribeFromPush()
                                if (ok) {
                                  setPushNotifs(false)
                                  toast.success(t('settings.pushDisabled'))
                                  if (userProfile) setUserProfile({ ...userProfile, push_enabled: false })
                                } else {
                                  toast.error(t('settings.pushFailed'))
                                }
                              }
                            } finally {
                              setPushLoading(false)
                            }
                          }}
                        />
                      </div>
                      {pushNotifs ? (
                        <div className="sm:col-span-2 p-3 rounded-lg bg-secondary/30 border border-border/60 space-y-2">
                          <p className="text-[10px] text-muted-foreground">{t('settings.pushTestHint')}</p>
                          {isDocumentVisible() && (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400">{t('settings.pushForegroundHint')}</p>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={async () => {
                              const result = await sendTestPush()
                              if (result.ok) {
                                if (result.local && result.remote) {
                                  toast.success(t('settings.pushTestSentBoth'))
                                } else if (result.local) {
                                  toast.success(t('settings.pushTestSentLocal'))
                                } else {
                                  toast.success(t('settings.pushTestSentRemote'))
                                }
                              } else {
                                toast.error(result.reason || t('settings.pushFailed'))
                              }
                            }}
                          >
                            {t('settings.pushTestButton')}
                          </Button>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 opacity-60">
                        <div>
                          <p className="text-xs font-medium">{t('settings.emailSummaries')}</p>
                          <p className="text-[10px] text-muted-foreground">{t('settings.emailSummariesDesc')}</p>
                        </div>
                        <Switch checked={emailNotifs} onCheckedChange={setEmailNotifs} />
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
                    <h2 className="text-lg font-semibold">{t('settings.household')}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{t('settings.householdDesc')}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                    {canEditHousehold ? (
                      <form onSubmit={handleUpdateHousehold} className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium">{t('settings.householdName')}</Label>
                          <Input required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} className="h-10" />
                        </div>
                        <Button type="submit" disabled={updatingHousehold} className="teal-btn-primary gap-2 rounded-lg">
                          <Save className="h-4 w-4" /> {updatingHousehold ? t('common.saving') : t('settings.updateName')}
                        </Button>
                      </form>
                    ) : (
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">{t('settings.householdName')}</Label>
                        <Input readOnly value={householdName} className="h-10 bg-secondary/50" />
                        <p className="text-[10px] text-muted-foreground">{t('settings.onlyAdminName')}</p>
                      </div>
                    )}
                    <div className="space-y-4 md:border-l md:border-border/60 md:pl-8">
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">{t('settings.inviteCode')}</Label>
                        <Input readOnly value={currentHousehold?.invite_code || ''} className="font-mono text-indigo-500 h-10" />
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {t('settings.inviteCodeNote')}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={leavingHousehold}
                        onClick={() => setShowLeaveConfirm(true)}
                        className="gap-2 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                      >
                        <LogOut className="h-4 w-4" /> {leavingHousehold ? t('settings.leaving') : t('settings.leaveHousehold')}
                      </Button>
                    </div>
                  </div>
                </div>
              )
            }
            return (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold">{t('settings.backups')}</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">{t('settings.backupsDesc')}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-secondary/50 flex flex-col gap-3 h-full">
                    <div>
                      <p className="text-sm font-medium">{t('settings.jsonBackup')}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{t('settings.jsonBackupDesc')}</p>
                    </div>
                    <Button onClick={handleExportDataJSON} className="teal-btn-primary gap-2 mt-auto w-fit">
                      <Download className="h-4 w-4" /> {t('settings.export')}
                    </Button>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/50 flex flex-col gap-3 h-full">
                    <div>
                      <p className="text-sm font-medium">{t('settings.printReport')}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{t('settings.printReportDesc')}</p>
                    </div>
                    <Button variant="outline" onClick={() => window.print()} className="gap-2 mt-auto w-fit">
                      <FileText className="h-4 w-4" /> {t('settings.print')}
                    </Button>
                  </div>
                </div>
              </div>
            )
          }}
        </SettingsShell>
      </div>

      <ConfirmDialog
        open={showLeaveConfirm}
        onOpenChange={setShowLeaveConfirm}
        title={t('settings.leaveHousehold')}
        description={t('settings.leaveConfirm')}
        confirmLabel={t('settings.leaveHousehold')}
        onConfirm={confirmLeaveHousehold}
        loading={leavingHousehold}
      />

      <ConfirmDialog
        open={showUpgradeConfirm}
        onOpenChange={setShowUpgradeConfirm}
        title={t('settings.upgradeToAdult')}
        description={t('settings.upgradeConfirm')}
        confirmLabel={t('settings.upgradeToAdult')}
        variant="default"
        onConfirm={confirmUpgradeToAdult}
        loading={upgradingRole}
      />
    </PageTransition>
  )
}
