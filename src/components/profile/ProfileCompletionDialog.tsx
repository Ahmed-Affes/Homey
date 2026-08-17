'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Cake, Sparkles } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Profile, ProfileGender } from '@/types/database'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'

interface ProfileCompletionDialogProps {
  profile: Profile
  onComplete: (profile: Profile) => void
}

export function ProfileCompletionDialog({ profile, onComplete }: ProfileCompletionDialogProps) {
  const { t } = useTranslation()
  const { setUserProfile } = useHouseholdStore()
  const [birthday, setBirthday] = useState(profile.birthday ?? '')
  const [gender, setGender] = useState<ProfileGender | ''>(profile.gender ?? '')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!birthday || !gender) {
      toast.error(t('profileSetup.requiredFields'))
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/profile/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birthday, gender }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save')

      const updated = json.profile as Profile
      setUserProfile(updated)
      onComplete(updated)
      toast.success(t('profileSetup.saved'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('profileSetup.failed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={true}>
      <DialogContent
        className="max-w-md sm:max-w-lg gap-0 p-0 overflow-hidden rounded-2xl"
        showCloseButton={false}
      >
        <div className="px-6 pt-6 pb-4 border-b border-border/60 bg-gradient-to-br from-indigo-500/10 via-transparent to-violet-500/5">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2 text-indigo-500">
              <Sparkles className="h-4 w-4" />
              <span className="text-[10px] font-semibold uppercase tracking-wider">{t('profileSetup.badge')}</span>
            </div>
            <DialogTitle className="text-xl">{t('profileSetup.title')}</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              {t('profileSetup.subtitle')}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="profile-birthday" className="text-xs font-medium flex items-center gap-1.5">
              <Cake className="h-3.5 w-3.5 text-indigo-500" /> {t('profileSetup.birthday')}
            </Label>
            <Input
              id="profile-birthday"
              type="date"
              required
              value={birthday}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setBirthday(e.target.value)}
              className="h-10 rounded-lg"
            />
            <p className="text-[10px] text-muted-foreground">{t('profileSetup.birthdayHint')}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-gender" className="text-xs font-medium">{t('profileSetup.gender')}</Label>
            <Select
              value={gender || ''}
              onValueChange={(val) => setGender(val as ProfileGender)}
            >
              <SelectTrigger id="profile-gender" className="h-10 w-full rounded-lg border-input bg-background">
                <SelectValue placeholder={t('profileSetup.genderSelect')} />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-border bg-popover">
                <SelectItem value="female">{t('settings.genderFemale')}</SelectItem>
                <SelectItem value="male">{t('settings.genderMale')}</SelectItem>
                <SelectItem value="other">{t('settings.genderOther')}</SelectItem>
                <SelectItem value="prefer_not_to_say">{t('settings.genderPreferNot')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button type="submit" disabled={saving} className="w-full teal-btn-primary h-10 rounded-lg">
            {saving ? t('common.saving') : t('profileSetup.continue')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
