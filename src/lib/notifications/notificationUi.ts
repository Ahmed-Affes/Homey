import {
  Bell,
  CalendarDays,
  ChefHat,
  ListChecks,
  MessageSquare,
  Sparkles,
  Trophy,
  UserPlus,
  UtensilsCrossed,
  BookHeart,
  type LucideIcon,
} from 'lucide-react'

export function notificationVisual(type: string): {
  icon: LucideIcon
  tone: string
} {
  if (type.startsWith('meal.')) {
    if (type === 'meal.wish_added') return { icon: Sparkles, tone: 'violet' }
    if (type === 'meal.chef_assigned') return { icon: ChefHat, tone: 'amber' }
    return { icon: UtensilsCrossed, tone: 'orange' }
  }
  if (type.startsWith('task.')) return { icon: ListChecks, tone: 'indigo' }
  if (type.startsWith('event.')) return { icon: CalendarDays, tone: 'sky' }
  if (type.startsWith('list.')) return { icon: ListChecks, tone: 'emerald' }
  if (type.startsWith('member.')) return { icon: UserPlus, tone: 'pink' }
  if (type === 'message.new') return { icon: MessageSquare, tone: 'indigo' }
  if (type === 'points.earned') return { icon: Trophy, tone: 'amber' }
  if (type === 'rewards.announced') return { icon: Trophy, tone: 'amber' }
  if (type.startsWith('memory.')) return { icon: BookHeart, tone: 'amber' }
  return { icon: Bell, tone: 'slate' }
}

export const TONE_CLASSES: Record<string, { bg: string; text: string; ring: string }> = {
  violet: { bg: 'bg-violet-500/12', text: 'text-violet-600 dark:text-violet-400', ring: 'ring-violet-500/20' },
  amber: { bg: 'bg-amber-500/12', text: 'text-amber-600 dark:text-amber-400', ring: 'ring-amber-500/20' },
  orange: { bg: 'bg-orange-500/12', text: 'text-orange-600 dark:text-orange-400', ring: 'ring-orange-500/20' },
  indigo: { bg: 'bg-indigo-500/12', text: 'text-indigo-600 dark:text-indigo-400', ring: 'ring-indigo-500/20' },
  sky: { bg: 'bg-sky-500/12', text: 'text-sky-600 dark:text-sky-400', ring: 'ring-sky-500/20' },
  emerald: { bg: 'bg-emerald-500/12', text: 'text-emerald-600 dark:text-emerald-400', ring: 'ring-emerald-500/20' },
  pink: { bg: 'bg-pink-500/12', text: 'text-pink-600 dark:text-pink-400', ring: 'ring-pink-500/20' },
  slate: { bg: 'bg-secondary', text: 'text-muted-foreground', ring: 'ring-border/60' },
}

export function timeAgoShort(iso: string, locale: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return locale === 'ar' ? 'الآن' : locale === 'fr' ? 'À l\'instant' : 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}
