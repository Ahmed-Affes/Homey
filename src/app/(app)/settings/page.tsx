'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Settings, User, Save } from 'lucide-react'

export default function SettingsPage() {
  const supabase = createClient()
  const { userProfile, setUserProfile } = useHouseholdStore()

  const [fullName, setFullName] = useState(userProfile?.full_name || '')
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || '')
  const [loading, setLoading] = useState(false)

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userProfile) return
    setLoading(true)

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          avatar_url: avatarUrl.trim() || null,
        })
        .eq('user_id', userProfile.user_id)

      if (error) throw error

      toast.success('Profile updated!')
      setUserProfile({
        ...userProfile,
        full_name: fullName.trim(),
        avatar_url: avatarUrl.trim() || null,
      })
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-indigo-400" /> Account Settings
        </h1>
        <p className="text-xs text-slate-400">Update your profile information and preferences</p>
      </div>

      <Card className="p-6 bg-slate-900/90 border-slate-800 rounded-2xl">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Full Name</Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="bg-slate-950 border-slate-800 text-white rounded-xl"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Avatar Image URL (Optional)</Label>
            <Input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="bg-slate-950 border-slate-800 text-white rounded-xl"
            />
          </div>

          <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl gap-2">
            <Save className="h-4 w-4" /> Save Profile
          </Button>
        </form>
      </Card>
    </div>
  )
}
