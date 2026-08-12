'use client'

import { ExternalLink, MapPin, Mic } from 'lucide-react'
import type { Message } from '@/types/database'
import { mapsLink, parseLocationContent } from '@/lib/chat/location'
import { useTranslation } from '@/components/providers/I18nProvider'

export function ChatMessageContent({ msg, isMe }: { msg: Message; isMe: boolean }) {
  const { t } = useTranslation()

  if (msg.deleted_at) {
    return <span className="text-xs italic opacity-80">{t('chat.messageDeleted')}</span>
  }

  const type = msg.type || msg.message_type || 'text'
  const mediaUrl = msg.file_url || (type !== 'text' && type !== 'location' ? msg.content : null)

  if (type === 'audio') {
    return (
      <div className="flex items-center gap-2 min-w-[180px]">
        <Mic className={`h-4 w-4 shrink-0 ${isMe ? 'text-amber-200' : 'text-amber-500'}`} />
        <audio controls src={mediaUrl || undefined} className="h-8 w-48 max-w-full" preload="metadata" />
      </div>
    )
  }

  if (type === 'image' && mediaUrl) {
    return (
      <a href={mediaUrl} target="_blank" rel="noopener noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={mediaUrl}
          alt={msg.content || t('chat.sharedImage')}
          className="max-w-full max-h-64 rounded-lg object-cover"
        />
        {msg.content ? <p className="mt-2 text-xs opacity-90">{msg.content}</p> : null}
      </a>
    )
  }

  if (type === 'location') {
    const loc = parseLocationContent(msg.content)
    if (!loc) return <span>{msg.content}</span>
    const href = mapsLink(loc.lat, loc.lng)
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex items-start gap-2 rounded-lg p-2 -m-1 transition-colors ${
          isMe ? 'hover:bg-white/10' : 'hover:bg-secondary/80'
        }`}
      >
        <MapPin className={`h-4 w-4 shrink-0 mt-0.5 ${isMe ? 'text-rose-200' : 'text-rose-500'}`} />
        <span className="min-w-0">
          <span className="font-medium block truncate">{loc.label}</span>
          {loc.address ? (
            <span className="text-[10px] opacity-80 line-clamp-2">{loc.address}</span>
          ) : null}
          <span className="text-[10px] opacity-70 flex items-center gap-1 mt-1">
            {t('chat.openInMaps')} <ExternalLink className="h-3 w-3" />
          </span>
        </span>
      </a>
    )
  }

  return <span className="whitespace-pre-wrap break-words">{msg.content}</span>
}
