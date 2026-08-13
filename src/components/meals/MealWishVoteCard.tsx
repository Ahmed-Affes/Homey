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
        'rounded-xl border p-3 space-y-2 transition-colors',
        status === 'leading'
          ? 'border-violet-500/35 bg-violet-500/[0.06]'
          : 'border-border/60 bg-secondary/30'
      )}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={onVote}
          aria-label={t('meals.voteFirst')}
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
                {stats.allVoted ? t('meals.familyPick') : t('meals.leading')}
              </Badge>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1 flex-wrap">
            <span>{author?.full_name?.split(' ')[0]} · {t(`meals.type.${wish.meal_type}`)}</span>
            {wish.offering_to_cook && (
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                <ChefHat className="h-3 w-3" /> {t('meals.willCook')}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[10px] px-2"
            disabled={!canPlan}
            title={!canPlan ? t('meals.needVotesToPlan') : undefined}
            onClick={onPlan}
          >
            {t('meals.planIt')}
          </Button>
          {canDelete && onDelete && (
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={onDelete}>
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pl-[50px]">
        <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden min-w-[4rem]">
          <div
            className={cn('h-full rounded-full transition-all', stats.allVoted ? 'bg-emerald-500' : 'bg-violet-500')}
            style={{ width: `${Math.max(pct, stats.count > 0 ? 8 : 0)}%` }}
          />
        </div>
        <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
          {stats.count}/{stats.total}
        </span>
        <div className="flex items-center -space-x-1.5 shrink-0">
          {members.slice(0, 6).map((m) => {
            const voted = stats.voted.some((v) => v.user_id === m.user_id)
            return (
              <span
                key={m.user_id}
                title={voted ? t('meals.voted') : t('meals.notVotedYet')}
              >
                <UserAvatar
                  userId={m.user_id}
                  name={m.full_name}
                  src={m.avatar_url}
                  className={cn('h-5 w-5 ring-2 ring-background', voted ? 'opacity-100' : 'opacity-35 grayscale')}
                  fallbackClassName="text-[7px]"
                />
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
