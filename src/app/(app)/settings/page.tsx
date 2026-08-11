'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  User,
  Home,
  Save,
  Download,
  FileText,
  LogOut,
  Bell,
  Sparkles,
} from 'lucide-react'

export default function SettingsPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, setCurrentHousehold, setUserProfile } = useHouseholdStore()

  // Profile Form State
  const [fullName, setFullName] = useState(userProfile?.full_name || '')
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || '')
  const [updatingProfile, setUpdatingProfile] = useState(false)

  // Household Form State
  const [householdName, setHouseholdName] = useState(currentHousehold?.name || '')
  const [updatingHousehold, setUpdatingHousehold] = useState(false)

  // Notifications Toggles
  const [emailNotifs, setEmailNotifs] = useState(true)
  const [pushNotifs, setPushNotifs] = useState(true)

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
        })
        .eq('user_id', userProfile.user_id)

      if (error) throw error

      setUserProfile({
        ...userProfile,
        full_name: fullName.trim(),
        avatar_url: avatarUrl.trim() || null,
      })

      toast.success('Profile updated successfully!')
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile')
    } finally {
      setUpdatingProfile(false)
    }
  }

  const handleUpdateHousehold = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !householdName.trim()) return
    setUpdatingHousehold(true)

    try {
      const { error } = await supabase
        .from('households')
        .update({ name: householdName.trim() })
        .eq('id', currentHousehold.id)

      if (error) throw error

      setCurrentHousehold({
        ...currentHousehold,
        name: householdName.trim(),
      })

      toast.success('Household name updated!')
    } catch (err: any) {
      toast.error(err.message || 'Failed to update household')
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

  const handleGeneratePDFReport = () => {
    window.print()
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      setCurrentHousehold(null)
      setUserProfile(null)
      toast.success('Signed out successfully')
      window.location.href = '/login'
    } catch (err) {
      window.location.href = '/login'
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Banner Studio Panel */}
      <div className="studio-panel ambient-glow-bg p-6 sm:p-8 space-y-4 relative overflow-hidden">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="teal-badge text-[10px] uppercase tracking-wider px-3 py-0.5 font-extrabold flex items-center gap-1">
              <Sparkles className="h-3 w-3 animate-pulse" /> Studio Control Panel
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Settings & Admin</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">Manage profile, household admin parameters, and backups</p>
        </div>
      </div>

      {/* Settings Multi-Tab System */}
      <Tabs defaultValue="profile" className="w-full space-y-6">
        <TabsList className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl flex flex-wrap sm:flex-nowrap items-center gap-2 w-full text-xs font-bold h-auto shadow-sm">
          <TabsTrigger value="profile" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white flex-1 justify-center gap-1.5">
            <User className="h-4 w-4" /> Profile & Security
          </TabsTrigger>
          <TabsTrigger value="household" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white flex-1 justify-center gap-1.5">
            <Home className="h-4 w-4" /> Household Admin
          </TabsTrigger>
          <TabsTrigger value="backups" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white flex-1 justify-center gap-1.5">
            <Download className="h-4 w-4" /> Backups & Reports
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Profile & Security */}
        <TabsContent value="profile">
          <Card className="studio-panel p-6 space-y-6 border-slate-200/80 dark:border-slate-800/80">
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Full Name</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 text-xs sm:text-sm font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Avatar Image URL (Optional)</Label>
                <Input
                  placeholder="https://images.unsplash.com/..."
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 text-xs sm:text-sm font-medium"
                />
              </div>

              <Button
                type="submit"
                disabled={updatingProfile}
                className="teal-btn-primary h-11 px-6 text-white font-extrabold rounded-2xl gap-2 text-xs sm:text-sm shadow-md"
              >
                <Save className="h-4 w-4" /> {updatingProfile ? 'Saving...' : 'Save Profile Updates'}
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-indigo-500 dark:text-indigo-400" /> Notifications & Alerts
              </h4>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">Email Notifications</span>
                  <span className="text-[11px] text-slate-500 font-medium">Receive weekly chore summaries and reminders</span>
                </div>
                <Switch checked={emailNotifs} onCheckedChange={setEmailNotifs} />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">Real-time Push Alerts</span>
                  <span className="text-[11px] text-slate-500 font-medium">Get instant popups when chores are completed</span>
                </div>
                <Switch checked={pushNotifs} onCheckedChange={setPushNotifs} />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <Button onClick={handleSignOut} variant="outline" className="border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-extrabold rounded-2xl gap-2 text-xs shadow-sm">
                <LogOut className="h-4 w-4" /> Sign Out Account
              </Button>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 2: Household Admin */}
        <TabsContent value="household">
          <Card className="studio-panel p-6 space-y-6 border-slate-200/80 dark:border-slate-800/80">
            <form onSubmit={handleUpdateHousehold} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Household Name</Label>
                <Input
                  required
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl h-11 text-xs sm:text-sm font-medium"
                />
              </div>

              <Button
                type="submit"
                disabled={updatingHousehold}
                className="teal-btn-primary h-11 px-6 text-white font-extrabold rounded-2xl gap-2 text-xs sm:text-sm shadow-md"
              >
                <Save className="h-4 w-4" /> {updatingHousehold ? 'Saving...' : 'Update Household Name'}
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <Label className="text-xs text-slate-700 dark:text-slate-300 font-bold">Household Invite Code</Label>
              <Input
                readOnly
                value={currentHousehold?.invite_code || ''}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-indigo-500 dark:text-indigo-400 font-mono rounded-xl h-11 text-sm font-bold"
              />
            </div>
          </Card>
        </TabsContent>

        {/* Tab 3: Backups & Reports */}
        <TabsContent value="backups">
          <Card className="studio-panel p-6 space-y-6 border-slate-200/80 dark:border-slate-800/80">
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Download Household JSON Backup</h4>
                  <p className="text-xs text-slate-500 font-medium">Export all tasks, events, and member parameters</p>
                </div>
                <Button onClick={handleExportDataJSON} className="teal-btn-primary h-10 px-5 text-xs font-extrabold rounded-2xl gap-2 shrink-0 shadow-sm">
                  <Download className="h-4 w-4" /> Export JSON
                </Button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Printable Household PDF Summary</h4>
                  <p className="text-xs text-slate-500 font-medium">Generate a printable schedule & chore list report</p>
                </div>
                <Button onClick={handleGeneratePDFReport} variant="outline" className="border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 h-10 px-5 text-xs font-extrabold rounded-2xl gap-2 shrink-0 shadow-sm">
                  <FileText className="h-4 w-4 text-indigo-500 dark:text-indigo-400" /> Print PDF Report
                </Button>
              </div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
