'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { copyToClipboard } from '@/lib/utils/clipboard'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Settings,
  User,
  Save,
  Shield,
  FileText,
  Download,
  Printer,
  Trash2,
  LogOut,
  Bell,
  Home,
  Copy,
  RefreshCw,
  Sparkles,
  Lock,
  FileSpreadsheet,
  AlertTriangle,
  Check,
} from 'lucide-react'

export default function SettingsPage() {
  const supabase = createClient()
  const { userProfile, currentHousehold, members, setUserProfile, setCurrentHousehold } = useHouseholdStore()

  // Profile Form State
  const [fullName, setFullName] = useState(userProfile?.full_name || '')
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Password State
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [updatingPassword, setUpdatingPassword] = useState(false)

  // Household Settings State
  const [householdName, setHouseholdName] = useState(currentHousehold?.name || '')
  const [savingHousehold, setSavingHousehold] = useState(false)
  const [inviteCode, setInviteCode] = useState(currentHousehold?.invite_code || '')

  // Notification Preferences
  const [emailDigest, setEmailDigest] = useState(true)
  const [taskAlerts, setTaskAlerts] = useState(true)
  const [eventAlerts, setEventAlerts] = useState(true)

  // Danger Zone Modals
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.full_name || '')
      setAvatarUrl(userProfile.avatar_url || '')
    }
    if (currentHousehold) {
      setHouseholdName(currentHousehold.name || '')
      setInviteCode(currentHousehold.invite_code || '')
    }
  }, [userProfile, currentHousehold])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userProfile) return
    setSavingProfile(true)

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          avatar_url: avatarUrl.trim() || null,
        })
        .eq('user_id', userProfile.user_id)

      if (error) throw error

      toast.success('Profile updated successfully!')
      setUserProfile({
        ...userProfile,
        full_name: fullName.trim(),
        avatar_url: avatarUrl.trim() || null,
      })
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPassword || newPassword.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match')
      return
    }
    setUpdatingPassword(true)

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error

      toast.success('Password updated successfully!')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      toast.error(err.message || 'Failed to update password')
    } finally {
      setUpdatingPassword(false)
    }
  }

  const handleSaveHousehold = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !householdName.trim()) return
    setSavingHousehold(true)

    try {
      const { error } = await supabase
        .from('households')
        .update({ name: householdName.trim() })
        .eq('id', currentHousehold.id)

      if (error) throw error

      toast.success('Household updated!')
      setCurrentHousehold({ ...currentHousehold, name: householdName.trim() })
    } catch (err: any) {
      toast.error(err.message || 'Failed to update household')
    } finally {
      setSavingHousehold(false)
    }
  }

  const handleRegenerateInviteCode = async () => {
    if (!currentHousehold) return
    try {
      const newCode = Math.random().toString(36).substring(2, 10)
      const { error } = await supabase
        .from('households')
        .update({ invite_code: newCode })
        .eq('id', currentHousehold.id)

      if (error) throw error

      setInviteCode(newCode)
      setCurrentHousehold({ ...currentHousehold, invite_code: newCode })
      toast.success('Generated new invite code!')
    } catch (err: any) {
      toast.error(err.message || 'Failed to regenerate code')
    }
  }

  const generateAvatarPreset = (seed: string) => {
    setAvatarUrl(`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(seed)}`)
  }

  // PDF Export Functionality
  const handleExportPDF = async () => {
    if (!currentHousehold) return
    toast.info('Generating Household PDF Report...')

    try {
      const { data: tasks } = await supabase.from('tasks').select('*').eq('household_id', currentHousehold.id)
      const { data: events } = await supabase.from('events').select('*').eq('household_id', currentHousehold.id)
      const { data: lists } = await supabase.from('lists').select('*').eq('household_id', currentHousehold.id)

      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        toast.error('Please allow popups to generate PDF report')
        return
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Homey Report - ${currentHousehold.name}</title>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #0f172a; }
              h1 { font-size: 28px; color: #4f46e5; margin-bottom: 4px; }
              .subtitle { font-size: 14px; color: #64748b; margin-bottom: 24px; }
              h2 { font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px; margin-top: 24px; color: #1e293b; }
              table { width: 100%; border-collapse: collapse; margin-top: 12px; }
              th, td { border: 1px solid #cbd5e1; padding: 10px 14px; text-align: left; font-size: 13px; }
              th { background-color: #f1f5f9; font-weight: bold; }
              .badge { display: inline-block; padding: 3px 8px; border-radius: 9999px; font-size: 11px; font-weight: bold; text-transform: uppercase; }
              .badge-high { background-color: #ffe4e6; color: #9f1239; }
              .badge-done { background-color: #dcfce7; color: #15803d; }
              .footer { margin-top: 40px; font-size: 12px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 16px; }
            </style>
          </head>
          <body>
            <h1>${currentHousehold.name} — Family OS Report</h1>
            <div class="subtitle">Generated on ${new Date().toLocaleDateString()} | Code: ${currentHousehold.invite_code}</div>

            <h2>Household Members (${members.length})</h2>
            <table>
              <thead><tr><th>Name</th><th>Role</th></tr></thead>
              <tbody>
                ${members.map((m) => `<tr><td><strong>${m.full_name}</strong></td><td>${m.role}</td></tr>`).join('')}
              </tbody>
            </table>

            <h2>Tasks & Chores Summary (${tasks?.length || 0})</h2>
            <table>
              <thead><tr><th>Task Title</th><th>Priority</th><th>Points</th><th>Status</th></tr></thead>
              <tbody>
                ${(tasks || []).map((t) => `
                  <tr>
                    <td>${t.title}</td>
                    <td><span class="badge badge-high">${t.priority}</span></td>
                    <td>+${t.points} pts</td>
                    <td><span class="badge badge-done">${t.status}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <h2>Scheduled Events (${events?.length || 0})</h2>
            <table>
              <thead><tr><th>Event Title</th><th>Start Time</th><th>Location</th></tr></thead>
              <tbody>
                ${(events || []).map((e) => `
                  <tr>
                    <td><strong>${e.title}</strong></td>
                    <td>${new Date(e.start_time).toLocaleString()}</td>
                    <td>${e.location || 'N/A'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="footer">Homey Family Operating System — Confidential Household Record</div>
            <script>
              window.onload = function() { window.print(); }
            </script>
          </body>
        </html>
      `)
      printWindow.document.close()
    } catch (err) {
      toast.error('Failed to generate PDF report')
    }
  }

  // JSON Download Backup
  const handleDownloadJSON = async () => {
    if (!currentHousehold) return
    try {
      const { data: tasks } = await supabase.from('tasks').select('*').eq('household_id', currentHousehold.id)
      const { data: events } = await supabase.from('events').select('*').eq('household_id', currentHousehold.id)
      const { data: lists } = await supabase.from('lists').select('*').eq('household_id', currentHousehold.id)

      const backupData = {
        household: currentHousehold,
        members,
        tasks: tasks || [],
        events: events || [],
        lists: lists || [],
        exported_at: new Date().toISOString(),
      }

      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(backupData, null, 2))}`
      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute('href', jsonString)
      downloadAnchor.setAttribute('download', `homey_${currentHousehold.name.toLowerCase().replace(/\s+/g, '_')}_backup.json`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()

      toast.success('JSON backup downloaded!')
    } catch (err) {
      toast.error('Failed to download JSON backup')
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    setCurrentHousehold(null)
    setUserProfile(null)
    window.location.href = '/login'
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header Banner - Parity with Tasks & Calendar */}
      <div className="clay-card-indigo p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-300 animate-pulse" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">Preferences & Controls</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">App Settings</h1>
          <p className="text-slate-300 text-sm font-medium">Manage profile, backups, notifications, and household controls</p>
        </div>

        <Button
          onClick={handleSignOut}
          className="clay-btn-secondary bg-slate-900/80 border-slate-700 text-rose-400 hover:bg-rose-950/40 font-bold rounded-2xl gap-2 px-5 h-11"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </Button>
      </div>

      {/* Tabs System */}
      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="bg-slate-900/80 border border-slate-800 p-2 rounded-2xl flex flex-wrap md:flex-nowrap items-center gap-2 w-full text-xs font-bold mb-8 h-auto">
          <TabsTrigger value="profile" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white gap-1.5 flex-1 justify-center">
            <User className="h-4 w-4" /> Profile & Security
          </TabsTrigger>
          <TabsTrigger value="household" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white gap-1.5 flex-1 justify-center">
            <Home className="h-4 w-4" /> Household Admin
          </TabsTrigger>
          <TabsTrigger value="exports" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white gap-1.5 flex-1 justify-center">
            <FileText className="h-4 w-4" /> Backups & Reports
          </TabsTrigger>
          <TabsTrigger value="notifications" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-indigo-600 data-[state=active]:text-white gap-1.5 flex-1 justify-center">
            <Bell className="h-4 w-4" /> Preferences
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Profile & Security */}
        <TabsContent value="profile" className="space-y-6">
          <Card className="clay-card p-6 border-slate-800 space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-white">Profile Details</h3>
                <p className="text-xs text-slate-400 font-medium">Update your name and avatar</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16 clay-pill ring-2 ring-indigo-500/40 shrink-0">
                  <AvatarImage src={avatarUrl} />
                  <AvatarFallback className="bg-indigo-600 text-white font-bold text-lg">
                    {fullName?.slice(0, 2).toUpperCase() || 'ME'}
                  </AvatarFallback>
                </Avatar>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">Quick Avatar Seeds</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {['Alex', 'Sam', 'Taylor', 'Jordan', 'Morgan'].map((seed) => (
                      <Button
                        key={seed}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => generateAvatarPreset(seed)}
                        className="h-7 text-[10px] border-slate-800 bg-slate-950/60 text-slate-300 hover:text-white rounded-lg font-bold"
                      >
                        {seed}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Full Name</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-indigo-500 font-medium text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Avatar Image URL</Label>
                <Input
                  placeholder="https://..."
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-indigo-500 font-mono text-xs"
                />
              </div>

              <Button
                type="submit"
                disabled={savingProfile}
                className="clay-btn-primary text-white font-bold rounded-2xl h-11 px-6 gap-2"
              >
                <Save className="h-4 w-4" /> Save Profile Details
              </Button>
            </form>
          </Card>

          {/* Change Password Card */}
          <Card className="clay-card p-6 border-slate-800 space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="h-10 w-10 rounded-2xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-pill">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-white">Security & Password</h3>
                <p className="text-xs text-slate-400 font-medium">Update your login password</p>
              </div>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">New Password</Label>
                  <Input
                    type="password"
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-purple-500 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-bold">Confirm Password</Label>
                  <Input
                    type="password"
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-purple-500 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={updatingPassword}
                className="clay-btn-primary bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-2xl h-11 px-6 gap-2"
              >
                <Shield className="h-4 w-4" /> Update Password
              </Button>
            </form>
          </Card>
        </TabsContent>

        {/* Tab 2: Household Admin */}
        <TabsContent value="household" className="space-y-6">
          <Card className="clay-card p-6 border-slate-800 space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill">
                <Home className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-white">Household Details</h3>
                <p className="text-xs text-slate-400 font-medium">Manage household name and invite settings</p>
              </div>
            </div>

            <form onSubmit={handleSaveHousehold} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300 font-bold">Household Name</Label>
                <Input
                  required
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  className="bg-slate-950/80 border-slate-800 text-white rounded-xl h-11 focus:border-indigo-500 font-medium text-xs sm:text-sm"
                />
              </div>

              <Button type="submit" disabled={savingHousehold} className="clay-btn-primary text-white font-bold rounded-2xl h-11 px-6 gap-2">
                <Save className="h-4 w-4" /> Update Household Name
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-800 space-y-3">
              <Label className="text-xs text-slate-300 font-bold">Invite Code & Link</Label>
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <div className="h-11 px-4 rounded-xl bg-slate-950/80 border border-slate-800 text-indigo-300 font-mono text-sm font-extrabold flex items-center justify-center w-full sm:w-auto">
                  {inviteCode}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Button
                    onClick={async () => {
                      await copyToClipboard(inviteCode)
                      toast.success('Code copied!')
                    }}
                    variant="outline"
                    className="border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 font-bold rounded-xl h-11 text-xs gap-1.5 flex-1"
                  >
                    <Copy className="h-4 w-4" /> Copy Code
                  </Button>

                  <Button
                    onClick={handleRegenerateInviteCode}
                    variant="outline"
                    className="border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 font-bold rounded-xl h-11 text-xs gap-1.5 flex-1"
                  >
                    <RefreshCw className="h-4 w-4 text-indigo-400" /> Regenerate
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 3: Backups & Reports */}
        <TabsContent value="exports" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="clay-card p-6 border-slate-800 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center clay-pill">
                  <Printer className="h-6 w-6" />
                </div>
                <h3 className="font-extrabold text-lg text-white">Household PDF Summary</h3>
                <p className="text-xs text-slate-400 leading-relaxed font-medium">
                  Generate a clean, printable PDF document containing all family members, chore task statuses, points, and scheduled events.
                </p>
              </div>

              <Button
                onClick={handleExportPDF}
                className="clay-btn-primary text-white font-bold rounded-2xl h-12 w-full gap-2 shadow-xl shadow-indigo-600/30"
              >
                <Printer className="h-5 w-5" /> Export Household PDF
              </Button>
            </Card>

            <Card className="clay-card p-6 border-slate-800 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-purple-500/20 text-purple-300 flex items-center justify-center clay-pill">
                  <Download className="h-6 w-6" />
                </div>
                <h3 className="font-extrabold text-lg text-white">Full JSON Backup</h3>
                <p className="text-xs text-slate-400 leading-relaxed font-medium">
                  Download a raw `.json` backup file of all tasks, lists, calendar events, and member rosters for offline storage.
                </p>
              </div>

              <Button
                onClick={handleDownloadJSON}
                className="clay-btn-primary bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-2xl h-12 w-full gap-2 shadow-xl shadow-purple-600/30"
              >
                <Download className="h-5 w-5" /> Download Backup (.json)
              </Button>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 4: Preferences & Notifications */}
        <TabsContent value="notifications" className="space-y-6">
          <Card className="clay-card p-6 border-slate-800 space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="h-10 w-10 rounded-2xl bg-pink-500/20 text-pink-300 flex items-center justify-center clay-pill">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-white">Notification Preferences</h3>
                <p className="text-xs text-slate-400 font-medium">Choose how and when Homey notifies you</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="space-y-0.5">
                  <span className="text-sm font-bold text-white block">Task Completion Alerts</span>
                  <span className="text-xs text-slate-400 block font-medium">Get notified when a family member completes a chore</span>
                </div>
                <Switch checked={taskAlerts} onCheckedChange={setTaskAlerts} />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="space-y-0.5">
                  <span className="text-sm font-bold text-white block">Event Reminders</span>
                  <span className="text-xs text-slate-400 block font-medium">Alerts for upcoming household calendar appointments</span>
                </div>
                <Switch checked={eventAlerts} onCheckedChange={setEventAlerts} />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="space-y-0.5">
                  <span className="text-sm font-bold text-white block">Weekly Summary Email</span>
                  <span className="text-xs text-slate-400 block font-medium">Receive a digest of chores completed and reward points</span>
                </div>
                <Switch checked={emailDigest} onCheckedChange={setEmailDigest} />
              </div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
