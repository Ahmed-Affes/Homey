'use client'

import { useState } from 'react'
import { CheckCheck, Copy, EyeOff, Loader2, MoreHorizontal, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Message, Profile } from '@/types/database'
import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChatMessageContent } from '@/components/chat/ChatMessageContent'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useTranslation } from '@/components/providers/I18nProvider'

export function ChatMessageItem({
  msg,
  isMe,
  sender,
  canDeleteForEveryone,
  onDeleteForEveryone,
  onDeleteForMe,
}: {
  msg: Message
  isMe: boolean
  sender: Profile | null
  canDeleteForEveryone: boolean
  onDeleteForEveryone: (msg: Message) => Promise<void>
  onDeleteForMe: (msg: Message) => Promise<void>
}) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState(false)
  const [deleteScope, setDeleteScope] = useState<'me' | 'everyone' | null>(null)
  const isDeleted = Boolean(msg.deleted_at)
  const type = msg.type || msg.message_type || 'text'
  const canCopy = !isDeleted && type === 'text' && Boolean(msg.content?.trim())
  const showMenu = !isDeleted && !deleting && (canCopy || canDeleteForEveryone || onDeleteForMe)

  const handleCopy = async () => {
    if (!msg.content) return
    try {
      await navigator.clipboard.writeText(msg.content)
      toast.success(t('chat.copied'))
    } catch {
      toast.error(t('chat.copyFailed'))
    }
  }

  const executeDelete = async () => {
    if (!deleteScope) return
    const scope = deleteScope
    setDeleting(true)
    try {
      if (scope === 'me') await onDeleteForMe(msg)
      else await onDeleteForEveryone(msg)
      toast.success(scope === 'me' ? t('chat.hiddenForMeToast') : t('chat.messageDeletedToast'))
      setDeleteScope(null)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('chat.deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className={`group flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
      {!isMe && (
        <UserAvatar
          userId={msg.sender_id}
          name={sender?.full_name}
          src={sender?.avatar_url}
          className="h-8 w-8 shrink-0 ring-2 ring-indigo-500/20"
          fallbackClassName="bg-indigo-600 text-white text-[10px] font-bold"
        />
      )}

      <div className="space-y-1 max-w-[80%] sm:max-w-[70%]">
        {!isMe && (
          <span className="text-[10px] font-extrabold text-muted-foreground pl-1 block">
            {sender?.full_name || t('common.familyMember')}
          </span>
        )}

        <div className={`flex items-end gap-1 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
          <div
            className={`p-3 rounded-2xl text-[13px] leading-relaxed shadow-sm ${
              isDeleted
                ? 'bg-secondary/40 border border-dashed border-border/60 text-muted-foreground italic'
                : isMe
                  ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-br-md'
                  : 'bg-card border border-border/70 rounded-bl-md'
            }`}
          >
            {deleting ? (
              <span className="flex items-center gap-2 text-xs opacity-80">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t('chat.deleting')}
              </span>
            ) : (
              <ChatMessageContent msg={msg} isMe={isMe} />
            )}
          </div>

          {showMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="h-7 w-7 rounded-md opacity-0 group-hover:opacity-100 focus:opacity-100 data-[popup-open]:opacity-100 inline-flex items-center justify-center text-muted-foreground hover:bg-secondary/80 transition-opacity shrink-0"
                title={t('chat.messageActions')}
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align={isMe ? 'end' : 'start'} className="w-48 rounded-xl">
                {canCopy && (
                  <DropdownMenuItem onClick={() => void handleCopy()} className="gap-2 cursor-pointer">
                    <Copy className="h-3.5 w-3.5" />
                    {t('chat.copyText')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setDeleteScope('me')} className="gap-2 cursor-pointer">
                  <EyeOff className="h-3.5 w-3.5" />
                  {t('chat.deleteForMe')}
                </DropdownMenuItem>
                {canDeleteForEveryone && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setDeleteScope('everyone')}
                      className="gap-2 cursor-pointer text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('chat.deleteForEveryone')}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className={`flex items-center gap-1 pr-1 ${isMe ? 'justify-end' : 'justify-start pl-1'}`}>
          <span className="text-[9px] text-muted-foreground font-mono">
            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {isMe && !isDeleted && <CheckCheck className="h-3 w-3 text-indigo-500" />}
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteScope}
        onOpenChange={(open) => { if (!open) setDeleteScope(null) }}
        title={deleteScope === 'everyone' ? t('chat.deleteForEveryone') : t('chat.deleteForMe')}
        description={deleteScope ? t(deleteScope === 'me' ? 'chat.deleteForMeConfirm' : 'chat.deleteForEveryoneConfirm') : ''}
        confirmLabel={deleteScope === 'everyone' ? t('chat.deleteForEveryone') : t('chat.deleteForMe')}
        onConfirm={executeDelete}
        loading={deleting}
      />
    </div>
  )
}
