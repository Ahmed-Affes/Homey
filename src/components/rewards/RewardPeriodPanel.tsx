'use client'

import { useEffect, useMemo, useState } from 'react'
import { Trophy, Crown, Megaphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { useTranslation } from '@/components/providers/I18nProvider'
import { isOwnerOrAdmin } from '@/lib/roles'
import {
  computeLeaderboard,
  getRewardPeriodStart,
  isPeriodElapsed,
  periodLabel,
  type RewardPeriodType,
} from '@/lib/rewards/rewardPeriod'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { UserAvatar } from '@/components/ui/UserAvatar'

export function RewardPeriodPanel() {
  const supabase = createClient()
  const { t, locale } = useTranslation()
  const { currentHousehold, userProfile, members, setCurrentHousehold } = useHouseholdStore()
  const [transactions, setTransactions] = useState<{ user_id: string; points: number; created_at: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [announcing, setAnnouncing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [savingType, setSavingType] = useState(false)

  const canManage = isOwnerOrAdmin(userProfile?.role)
  const periodType = (currentHousehold?.reward_period_type || 'manual') as RewardPeriodType
  const periodStart = getRewardPeriodStart(currentHousehold)
  const elapsed = isPeriodElapsed(currentHousehold)

  useEffect(() => {
    async function load() {
      if (!members.length) { setLoading(false); return }
      try {
        const ids = members.map((m) => m.user_id)
        const { data } = await supabase
          .from('points_transactions')
          .select('user_id, points, created_at')
          .in('user_id', ids)
        setTransactions(data ?? [])
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [members, supabase, currentHousehold?.reward_period_start])

  const leaderboard = useMemo(
    () => computeLeaderboard(members, transactions, periodStart),
    [members, transactions, periodStart]
  )

  const top3 = leaderboard.filter((l) => l.points > 0).slice(0, 3)

  const handleAnnounce = async () => {
    if (!currentHousehold) return
    setAnnouncing(true)
    try {
      const res = await fetch('/api/rewards/period', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')

      setCurrentHousehold({
        ...currentHousehold,
        reward_period_start: new Date().toISOString(),
      })
      setTransactions([])
      toast.success(t('rewards.announcedToast', { name: data.winners?.[0]?.full_name || '—' }))
      setConfirmOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('rewards.announceFailed'))
    } finally {
      setAnnouncing(false)
    }
  }

  const handleTypeChange = async (type: RewardPeriodType) => {
    if (!currentHousehold || !canManage) return
    setSavingType(true)
    try {
      const res = await fetch('/api/rewards/period', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reward_period_type: type }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setCurrentHousehold({ ...currentHousehold, reward_period_type: type })
      toast.success(t('rewards.settingsSaved'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('rewards.settingsFailed'))
    } finally {
      setSavingType(false)
    }
  }

  if (loading) return null

  return (
    <div className="studio-panel p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-amber-500" /> {t('rewards.periodTitle')}
          </p>
          <p className="text-xs text-muted-foreground mt-1">{t('rewards.periodDesc')}</p>
        </div>
        {canManage && (
          <Button
            size="sm"
            className="teal-btn-primary h-8 rounded-lg gap-1.5 shrink-0"
            onClick={() => setConfirmOpen(true)}
            disabled={top3.length === 0}
          >
            <Megaphone className="h-3.5 w-3.5" />
            {t('rewards.announceWinners')}
          </Button>
        )}
      </div>

      {elapsed && canManage && (
        <p className="text-xs rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 px-3 py-2 border border-amber-500/20">
          {t('rewards.periodElapsed')}
        </p>
      )}

      {canManage && (
        <div className="flex flex-wrap gap-1.5">
          {(['manual', 'weekly', 'biweekly', 'monthly'] as const).map((type) => (
            <button
              key={type}
              type="button"
              disabled={savingType}
              onClick={() => void handleTypeChange(type)}
              className={cn(
                'px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-colors',
                periodType === type
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                  : 'border-border/60 text-muted-foreground hover:text-foreground'
              )}
            >
              {periodLabel(type, locale === 'ar' ? 'ar' : locale === 'fr' ? 'fr' : 'en')}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {top3.length === 0 ? (
          <p className="text-xs text-muted-foreground sm:col-span-3 py-2">{t('rewards.noPointsYet')}</p>
        ) : (
          top3.map((item, i) => {
            const member = members.find((m) => m.user_id === item.user_id)
            return (
              <div
                key={item.user_id}
                className={cn(
                  'flex items-center gap-2.5 p-2.5 rounded-xl border',
                  i === 0 ? 'border-amber-500/30 bg-amber-500/5' : 'border-border/50 bg-secondary/20'
                )}
              >
                {i === 0 ? <Crown className="h-4 w-4 text-amber-500 shrink-0" /> : (
                  <span className="text-xs font-bold font-mono text-muted-foreground w-4 text-center">{item.rank}</span>
                )}
                <UserAvatar
                  userId={item.user_id}
                  name={item.full_name}
                  src={member?.avatar_url}
                  className="h-8 w-8"
                  fallbackClassName="bg-indigo-600 text-white text-[10px]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{item.full_name.split(' ')[0]}</p>
                  <p className="text-[10px] text-amber-600 font-mono">{item.points} {t('dashboard.points').toLowerCase()}</p>
                </div>
              </div>
            )
          })
        )}
      </div>

      <p className="text-[10px] text-muted-foreground">{t('rewards.parentsOnly')}</p>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('rewards.confirmTitle')}
        description={t('rewards.confirmDesc', { name: top3[0]?.full_name || '—', pts: top3[0]?.points ?? 0 })}
        confirmLabel={announcing ? t('common.saving') : t('rewards.announceWinners')}
        onConfirm={handleAnnounce}
        loading={announcing}
      />
    </div>
  )
}
