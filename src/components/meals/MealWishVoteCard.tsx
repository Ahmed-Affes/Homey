'use client'

import { cn } from '@/lib/utils'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { Profile } from '@/types/database'
import type { MealWishRow } from '@/lib/meals/mealHelpers'
import { wishPollStatus, wishVoteStats, canPlanWishFromStats, type WishVoteRow } from '@/lib/meals/wishVoteProgress'
import { ThumbsUp, Trash2, Trophy, ChefHat } from 'lucide-react'

interface MealWishVoteCardProps {
  wish: MealWishRow
  wishes: MealWishRow[]
  votes: WishVoteRow[]
  members: Profile[]
  currentUserId?: string
  canDelete?: boolean
  onVote: () => void
  onPlan: () => void
  onDelete?: () => void
}

export function MealWishVoteCard({
  wish,
  wishes,
  votes,
  members,
  currentUserId,
  canDelete,
  onVote,
  onPlan,
  onDelete,
}: MealWishVoteCardProps) {
  const { t } = useTranslation()
  const author = members.find((m) => m.user_id === wish.user_id)
  const stats = wishVoteStats(wish.id, votes, members, currentUserId)
  const status = wishPollStatus(wish.id, wishes, votes, members)
  const pct = Math.round(stats.ratio * 100)
  const canPlan = canPlanWishFromStats(stats)

  return (
    <div
      className={cn(
        'rounded-xl border p-3 space-y-2.5 transition-colors',
        status === 'leading'
          ? 'border-violet-500/35 bg-violet-500/[0.06]'
          : 'border-border/60 bg-secondary/30'
      )}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={onVote}
          className={cn(
            'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg shrink-0 min-w-[42px] transition-colors',
            stats.currentUserVoted
              ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/25'
              : 'bg-background border border-border hover:border-violet-500/40'
          )}
        >
          <ThumbsUp className="h-3.5 w-3.5" />
          <span className="font-mono text-[10px] font-bold">{stats.count}</span>
        </button>

        <UserAvatar
          userId={wish.user_id}
          name={author?.full_name}
          src={author?.avatar_url}
          className="h-8 w-8 shrink-0"
          fallbackClassName="text-[9px] bg-violet-600 text-white"
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-sm font-semibold truncate">{wish.wish_text}</p>
            {status === 'leading' && stats.count > 0 && (
              <Badge className="text-[9px] h-5 bg-violet-600/15 text-violet-700 dark:text-violet-300 border-violet-500/25 gap-0.5">
                <Trophy className="h-3 w-3" />
                {stats.allVoted ? t('meals.familyPick') : stats.hasMajority ? t('meals.leading') : t('meals.topWish')}
              </Badge>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {author?.full_name?.split(' ')[0]} · {t(`meals.type.${wish.meal_type}`)}
            {wish.offering_to_cook && (
              <span className="inline-flex items-center gap-0.5 ml-1 text-amber-600 dark:text-amber-400">
                · <ChefHat className="h-3 w-3 inline" /> {t('meals.willCook')}
              </span>
            )}
          </p>
          {wish.offering_to_cook && wish.chef_pitch && (
            <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2 italic">&ldquo;{wish.chef_pitch}&rdquo;</p>
          )}
        </div>

        <div className="flex flex-col gap-1 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[10px] px-2"
            disabled={!canPlan}
            title={canPlan ? t('meals.planItHint') : t('meals.needVotesToPlan')}
            onClick={onPlan}
          >
            {t('meals.planIt')}
          </Button>
          {!canPlan && stats.count === 0 && (
            <p className="text-[9px] text-muted-foreground text-right max-w-[72px] leading-tight">{t('meals.voteFirst')}</p>
          )}
          {!canPlan && stats.count > 0 && (
            <p className="text-[9px] text-muted-foreground text-right max-w-[72px] leading-tight">{t('meals.needMoreVotes')}</p>
          )}
          {canDelete && onDelete && (
            <Button variant="ghost" size="sm" className="h-7 text-[10px] text-destructive px-2" onClick={onDelete}>
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1.5 pl-[50px]">
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="text-muted-foreground">{t('meals.votesProgress', { count: stats.count, total: stats.total })}</span>
          <span className="font-mono text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              stats.allVoted ? 'bg-emerald-500' : 'bg-violet-500'
            )}
            style={{ width: `${Math.max(pct, stats.count > 0 ? 8 : 0)}%` }}
          />
        </div>

        <div className="flex items-center gap-1 flex-wrap pt-0.5">
          {members.map((m) => {
            const voted = stats.voted.some((v) => v.user_id === m.user_id)
            return (
              <span key={m.user_id} title={voted ? t('meals.voted') : t('meals.notVotedYet')} className="inline-flex">
                <UserAvatar
                  userId={m.user_id}
                  name={m.full_name}
                  src={m.avatar_url}
                  className={cn('h-6 w-6 ring-2', voted ? 'ring-violet-500/50 opacity-100' : 'ring-border opacity-35 grayscale')}
                  fallbackClassName="text-[8px]"
                />
              </span>
            )
          })}
        </div>

        {stats.pending.length > 0 && !stats.allVoted && (
          <p className="text-[10px] text-muted-foreground leading-snug">
            {t('meals.waitingOn', {
              names: stats.pending.map((m) => m.full_name?.split(' ')[0]).filter(Boolean).join(', '),
            })}
            {stats.hasMajority && (
              <span className="block mt-0.5 text-violet-600 dark:text-violet-400">{t('meals.majorityCanPlan')}</span>
            )}
          </p>
        )}

        {stats.allVoted && stats.count > 0 && (
          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">{t('meals.allVotedDone')}</p>
        )}
      </div>
    </div>
  )
}
