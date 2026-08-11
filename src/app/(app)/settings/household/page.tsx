'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Home, Save, Copy, RefreshCw, Key, Share2, Loader2 } from 'lucide-react'

export default function HouseholdSettingsPage() {
  const supabase = createClient()
  const { currentHousehold, setCurrentHousehold, userProfile } = useHouseholdStore()

  const [name, setName] = useState(currentHousehold?.name || '')
  const [loading, setLoading] = useState(false)
  const [regenerating, setRegenerating] = useState(false)

  const handleSaveHousehold = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !name.trim()) return
    setLoading(true)

    try {
      const { error } = await supabase
        .from('households')
        .update({ name: name.trim() })
        .eq('id', currentHousehold.id)

      if (error) throw error

      toast.success('Household name updated!')
      setCurrentHousehold({ ...currentHousehold, name: name.trim() })
    } catch (err: any) {
      toast.error(err.message || 'Failed to update household')
    } finally {
      setLoading(false)
    }
  }

  const copyCode = () => {
    if (currentHousehold?.invite_code) {
      navigator.clipboard.writeText(currentHousehold.invite_code)
      toast.success('Invite code copied to clipboard!')
    }
  }

  const copyLink = () => {
    if (currentHousehold?.invite_code) {
      const link = `${window.location.origin}/invite/${currentHousehold.invite_code}`
      navigator.clipboard.writeText(link)
      toast.success('Invite link copied to clipboard!')
    }
  }

  const handleRegenerateCode = async () => {
    if (!currentHousehold) return
    const isOwner = userProfile?.role === 'owner' || userProfile?.role === 'admin'
    if (!isOwner) {
      toast.error('Only household owners or admins can regenerate the invite code.')
      return
    }

    setRegenerating(true)
    try {
      const newCode = Math.random().toString(36).substring(2, 10)

      const { error } = await supabase
        .from('households')
        .update({ invite_code: newCode })
        .eq('id', currentHousehold.id)

      if (error) throw error

      const updatedHousehold = { ...currentHousehold, invite_code: newCode }
      setCurrentHousehold(updatedHousehold)
      toast.success('New invite code generated! Old invite links are now invalidated.')
    } catch (err: any) {
      toast.error(err.message || 'Failed to regenerate invite code')
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
          <Home className="h-7 w-7 text-indigo-500 dark:text-indigo-400" /> Household Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Manage household parameters, name, and invite parameters</p>
      </div>

      <Card className="studio-panel p-6 border-slate-200 dark:border-slate-800 rounded-3xl space-y-6 shadow-xl bg-white/90 dark:bg-slate-900/90">
        <form onSubmit={handleSaveHousehold} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-700 dark:text-slate-300 font-extrabold">Household Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl h-11 font-medium"
            />
          </div>

          {(userProfile?.role === 'owner' || userProfile?.role === 'admin') && (
            <Button type="submit" disabled={loading} className="teal-btn-primary font-extrabold rounded-2xl gap-2 h-10 px-5 text-xs shadow-md">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save Household Name</>}
            </Button>
          )}
        </form>

        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-slate-700 dark:text-slate-300 font-extrabold flex items-center gap-1.5">
              <Key className="h-4 w-4 text-indigo-500 dark:text-indigo-400" /> Active Household Invite Code
            </Label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Share this 8-character code or invite link with your family members to let them join.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Input
              readOnly
              value={currentHousehold?.invite_code || ''}
              className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-indigo-500 dark:text-indigo-400 font-mono font-black text-sm rounded-2xl h-11 text-center sm:text-left"
            />
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" onClick={copyCode} className="flex-1 sm:flex-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-2xl h-11 px-4 text-xs gap-1.5 shadow-xs">
                <Copy className="h-4 w-4" /> Copy Code
              </Button>
              <Button variant="outline" onClick={copyLink} className="flex-1 sm:flex-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-2xl h-11 px-4 text-xs gap-1.5 shadow-xs">
                <Share2 className="h-4 w-4 text-indigo-500 dark:text-indigo-400" /> Copy Link
              </Button>
            </div>
          </div>

          {(userProfile?.role === 'owner' || userProfile?.role === 'admin') && (
            <div className="pt-2">
              <Button
                variant="ghost"
                onClick={handleRegenerateCode}
                disabled={regenerating}
                className="text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold rounded-xl gap-1.5"
              >
                {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Regenerate New Invite Code (Invalidates Old Code)
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
