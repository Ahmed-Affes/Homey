'use client'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { usePresenceOptional } from '@/components/providers/PresenceProvider'
import { cn } from '@/lib/utils'

function dotSizeForAvatar(className?: string) {
  if (!className) return 'h-2.5 w-2.5'
  if (/h-3\.5|w-3\.5|size-3\.5/.test(className)) return 'h-1.5 w-1.5 ring-1'
  if (/h-5|w-5|size-5/.test(className)) return 'h-1.5 w-1.5 ring-[1.5px]'
  if (/h-6|w-6|size-6/.test(className)) return 'h-2 w-2 ring-[1.5px]'
  if (/h-12|w-12|h-14|w-14|h-24|w-24/.test(className)) return 'h-3.5 w-3.5 ring-2'
  return 'h-2.5 w-2.5 ring-2'
}

export function UserAvatar({
  userId,
  name,
  src,
  className,
  fallbackClassName,
  showPresence = true,
}: {
  userId?: string | null
  name?: string | null
  src?: string | null
  className?: string
  fallbackClassName?: string
  /** Set false for your own avatar in tiny picker rows if desired */
  showPresence?: boolean
}) {
  const presence = usePresenceOptional()
  const initials = name?.slice(0, 2).toUpperCase() || '?'
  const status = userId && presence ? presence.getStatus(userId) : 'offline'
  const isOnline = status === 'online' || status === 'away'

  return (
    <div className="relative inline-flex shrink-0">
      <Avatar className={className}>
        <AvatarImage src={src || ''} alt={name || ''} />
        <AvatarFallback className={fallbackClassName}>{initials}</AvatarFallback>
      </Avatar>
      {showPresence && userId && presence && (
        <span
          className={cn(
            'absolute bottom-0 right-0 rounded-full ring-background',
            dotSizeForAvatar(className),
            isOnline ? 'bg-emerald-500' : 'bg-zinc-400 dark:bg-zinc-600'
          )}
          aria-label={isOnline ? 'Online' : 'Offline'}
        />
      )}
    </div>
  )
}
