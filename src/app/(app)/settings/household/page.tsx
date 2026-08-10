'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Home, Save, Copy } from 'lucide-react'

export default function HouseholdSettingsPage() {
  const supabase = createClient()
  const { currentHousehold, setCurrentHousehold, userProfile } = useHouseholdStore()

  const [name, setName] = useState(currentHousehold?.name || '')
  const [loading, setLoading] = useState(false)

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

      toast.success('Household updated!')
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
      toast.success('Invite code copied!')
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Home className="h-6 w-6 text-purple-400" /> Household Settings
        </h1>
        <p className="text-xs text-slate-400">Manage household name and invite parameters</p>
      </div>

      <Card className="p-6 bg-slate-900/90 border-slate-800 rounded-2xl space-y-6">
        <form onSubmit={handleSaveHousehold} className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Household Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-slate-950 border-slate-800 text-white rounded-xl"
            />
          </div>

          {(userProfile?.role === 'owner' || userProfile?.role === 'admin') && (
            <Button type="submit" disabled={loading} className="bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl gap-2">
              <Save className="h-4 w-4" /> Save Household
            </Button>
          )}
        </form>

        <div className="pt-4 border-t border-slate-800 space-y-2">
          <Label className="text-xs text-slate-300">Invite Code</Label>
          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={currentHousehold?.invite_code || ''}
              className="bg-slate-950 border-slate-800 text-indigo-300 font-mono rounded-xl"
            />
            <Button variant="outline" onClick={copyCode} className="border-slate-800 bg-slate-950 text-slate-200">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
