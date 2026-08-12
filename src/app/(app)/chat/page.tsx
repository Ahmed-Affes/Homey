'use client'

import { useState, useEffect, useRef, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { emitNotification } from '@/lib/notifications/client'
import { getRoleLabelI18n } from '@/lib/roles'
import { PresenceLabel } from '@/components/ui/PresenceIndicator'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import {
  Send,
  Mic,
  MessageSquare,
  StopCircle,
  Hash,
  Search,
  ArrowLeft,
  CheckCheck,
  ImagePlus,
  MapPin,
  Loader2,
} from 'lucide-react'
import { PageTransition } from '@/components/design/motion'
import { Message, Profile, MessageType } from '@/types/database'
import { useTranslation } from '@/components/providers/I18nProvider'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { ChatMessageContent } from '@/components/chat/ChatMessageContent'
import { LocationShareDialog } from '@/components/chat/LocationShareDialog'
import { uploadChatAudio, uploadChatImage } from '@/lib/chat/media'
import type { ChatLocationPayload } from '@/lib/chat/location'

function ChatLoading() {
  const { t } = useTranslation()
  return <div className="text-center py-16 text-muted-foreground text-sm">{t('chat.loading')}</div>
}

export default function ChatPage() {
  return (
    <Suspense fallback={<ChatLoading />}>
      <ChatPageContent />
    </Suspense>
  )
}

function ChatPageContent() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const dmUserId = searchParams.get('dm')
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [activeTab, setActiveTab] = useState<'group' | 'dm'>('group')
  const [selectedDmUser, setSelectedDmUser] = useState<Profile | null>(null)

  const [groupConvId, setGroupConvId] = useState<string | null>(null)
  const [activeConvId, setActiveConvId] = useState<string | null>(null)

  const [messages, setMessages] = useState<Message[]>([])
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [locationOpen, setLocationOpen] = useState(false)

  // Mobile View Toggle ('sidebar' | 'chat')
  const [mobileView, setMobileView] = useState<'sidebar' | 'chat'>('sidebar')

  // Voice recording state
  const [recording, setRecording] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const imageInputRef = useRef<HTMLInputElement>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const shouldAutoScrollRef = useRef(false)
  const openedDmRef = useRef<string | null>(null)
  const dmRequestSeqRef = useRef(0)

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = messagesScrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
  }, [])

  // Resolve group conversation once per household — never reset an open DM
  useEffect(() => {
    if (!currentHousehold?.id) {
      setLoading(false)
      return
    }

    let cancelled = false

    async function initGroupChat() {
      try {
        const { data: conv } = await supabase
          .from('conversations')
          .select('id')
          .eq('household_id', currentHousehold!.id)
          .eq('type', 'group')
          .maybeSingle()

        let cId = conv?.id
        if (!cId) {
          const { data: newConv } = await supabase
            .from('conversations')
            .insert({
              household_id: currentHousehold!.id,
              name: 'General Family Chat',
              type: 'group',
            })
            .select('id')
            .single()

          cId = newConv?.id
        }

        if (cancelled || !cId) return

        setGroupConvId(cId)
        setActiveConvId((prev) => prev ?? cId)
      } catch (err) {
        console.error('Error setting up group chat:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    initGroupChat()
    return () => {
      cancelled = true
    }
  }, [currentHousehold?.id, supabase])

  // Ensure current user is in the group conversation
  useEffect(() => {
    if (!groupConvId || !userProfile?.user_id) return
    void supabase.from('conversation_members').upsert(
      { conversation_id: groupConvId, user_id: userProfile.user_id },
      { onConflict: 'conversation_id,user_id', ignoreDuplicates: true }
    )
  }, [groupConvId, userProfile?.user_id, supabase])

  // Load messages whenever the active conversation changes
  useEffect(() => {
    if (!activeConvId) return

    let cancelled = false
    setMessagesLoading(true)
    setMessages([])

    async function loadMessages() {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', activeConvId)
          .order('created_at', { ascending: true })

        if (error) throw error
        if (cancelled || !data) return

        setMessages(data as Message[])
        if (shouldAutoScrollRef.current) {
          requestAnimationFrame(() => scrollToBottom('smooth'))
        }
      } catch (err) {
        console.error('Error fetching messages:', err)
      } finally {
        if (!cancelled) setMessagesLoading(false)
      }
    }

    loadMessages()
    return () => {
      cancelled = true
    }
  }, [activeConvId, scrollToBottom, supabase])

  // Handle Realtime Subscription
  useEffect(() => {
    if (!activeConvId) return

    const channel = supabase
      .channel(`chat_${activeConvId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConvId}`,
        },
        (payload: RealtimePostgresChangesPayload<Message>) => {
          const newMsg = payload.new as Message
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
          if (shouldAutoScrollRef.current) {
            requestAnimationFrame(() => scrollToBottom('smooth'))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeConvId, scrollToBottom])

  const selectGroupChat = () => {
    setActiveTab('group')
    setSelectedDmUser(null)
    shouldAutoScrollRef.current = true
    if (groupConvId) setActiveConvId(groupConvId)
    setMobileView('chat')
  }

  const selectDmUser = useCallback(async (targetUser: Profile) => {
    if (!currentHousehold || !userProfile) return
    const requestSeq = ++dmRequestSeqRef.current
    setActiveTab('dm')
    setSelectedDmUser(targetUser)
    setMobileView('chat')
    shouldAutoScrollRef.current = true

    try {
      const res = await fetch('/api/chat/dm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId: targetUser.user_id }),
      })
      const json = await res.json()
      if (requestSeq !== dmRequestSeqRef.current) return
      if (!res.ok || !json.conversationId) {
        toast.error(json.error || t('chat.failedOpenChat'))
        return
      }
      setActiveConvId(json.conversationId)
    } catch {
      if (requestSeq !== dmRequestSeqRef.current) return
      toast.error(t('chat.failedOpenDm'))
    }
  }, [currentHousehold, userProfile, t])

  // Open DM from ?dm=userId query param (e.g. from profile or family page)
  useEffect(() => {
    if (!dmUserId || loading || !userProfile || members.length === 0) return
    if (dmUserId === userProfile.user_id) return
    if (openedDmRef.current === dmUserId) return
    const target = members.find((m) => m.user_id === dmUserId)
    if (target) {
      openedDmRef.current = dmUserId
      shouldAutoScrollRef.current = true
      selectDmUser(target)
    }
  }, [dmUserId, loading, userProfile, members, selectDmUser])

  const insertAndNotify = async (payload: {
    type: MessageType
    content: string | null
    file_url?: string | null
  }) => {
    if (!activeConvId || !userProfile) return null

    const { data: newMsg, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: activeConvId,
        sender_id: userProfile.user_id,
        content: payload.content,
        type: payload.type,
        file_url: payload.file_url ?? null,
      })
      .select()
      .single()

    if (error) throw error

    if (newMsg && currentHousehold) {
      const otherMembers = members.filter((m) => m.user_id !== userProfile.user_id)
      void emitNotification({
        householdId: currentHousehold.id,
        type: 'message.new',
        metadata: { actor: userProfile.full_name?.split(' ')[0] || t('common.someone') },
        targetUserIds:
          activeTab === 'group'
            ? otherMembers.map((m) => m.user_id)
            : selectedDmUser
              ? [selectedDmUser.user_id]
              : dmUserId
                ? [dmUserId]
                : [],
        link: '/chat',
      })
      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev
        return [...prev, newMsg as Message]
      })
    }

    shouldAutoScrollRef.current = true
    requestAnimationFrame(() => scrollToBottom('smooth'))
    return newMsg
  }

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!content.trim() || !activeConvId || !userProfile || sending || uploadingMedia) return
    setSending(true)
    try {
      await insertAndNotify({ type: 'text', content: content.trim() })
      setContent('')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('chat.failedSend'))
    } finally {
      setSending(false)
    }
  }

  const handleSendLocation = async (location: ChatLocationPayload) => {
    if (!activeConvId || !userProfile || sending || uploadingMedia) return
    setSending(true)
    try {
      await insertAndNotify({
        type: 'location',
        content: JSON.stringify(location),
      })
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('chat.failedSend'))
    } finally {
      setSending(false)
    }
  }

  const handleImageSelect = async (fileList: FileList | null) => {
    if (!fileList?.length || !currentHousehold || !activeConvId || uploadingMedia) return
    setUploadingMedia(true)
    try {
      for (const file of Array.from(fileList).slice(0, 4)) {
        const url = await uploadChatImage(supabase, currentHousehold.id, activeConvId, file)
        await insertAndNotify({ type: 'image', content: null, file_url: url })
      }
      toast.success(t('chat.imageSent'))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('chat.failedSend'))
    } finally {
      setUploadingMedia(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  const addEmoji = (emoji: string) => {
    setContent((prev) => prev + emoji)
  }

  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' })
        stream.getTracks().forEach((track) => track.stop())
        if (!currentHousehold || !activeConvId || audioBlob.size === 0) return
        setUploadingMedia(true)
        try {
          const url = await uploadChatAudio(supabase, currentHousehold.id, activeConvId, audioBlob)
          await insertAndNotify({ type: 'audio', content: null, file_url: url })
          toast.success(t('chat.voiceSent'))
        } catch (err: unknown) {
          toast.error(err instanceof Error ? err.message : t('chat.failedSend'))
        } finally {
          setUploadingMedia(false)
        }
      }

      mediaRecorder.start()
      setRecording(true)
      toast.info(t('chat.recording'))
    } catch {
      toast.error(t('chat.micDenied'))
    }
  }

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop()
      setRecording(false)
    }
  }

  const getSenderProfile = (senderId: string | null) => {
    if (!senderId) return null
    if (senderId === userProfile?.user_id) return userProfile
    return members.find((m) => m.user_id === senderId || m.id === senderId) || null
  }

  const otherMembers = members.filter((m) => m.user_id !== userProfile?.user_id)
  const filteredOtherMembers = otherMembers.filter((m) =>
    m.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  if (loading) {
    return <ChatLoading />
  }

  return (
    <PageTransition>
      <div className="h-[calc(100dvh-3.5rem-5.5rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-3.5rem)]" aria-hidden />
      <div className="fixed inset-x-0 top-14 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:left-[272px] md:bottom-0 z-10 flex flex-col bg-background/95 backdrop-blur-sm p-2 sm:p-3 md:p-4">
        <div className="flex items-center justify-between gap-2 pb-2 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500">{t('chat.badge')}</p>
            <h1 className="text-base font-semibold leading-tight">{t('chat.title')}</h1>
          </div>
          <p className="text-[10px] text-muted-foreground hidden sm:block truncate max-w-[40%]">{t('chat.description')}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 flex-1 min-h-0 rounded-xl border border-border/60 overflow-hidden bg-card/30 shadow-sm">
        {/* Sidebar */}
        <div
          className={`lg:col-span-4 flex flex-col min-h-0 border-r border-border/60 bg-background/80 ${
            mobileView === 'chat' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-2.5 border-b border-border/60">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('chat.searchMembers')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
            <div className="space-y-1.5">
              <p className="section-label px-1">{t('chat.channels')}</p>
              <button
                type="button"
                onClick={selectGroupChat}
                className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors ${
                  activeTab === 'group' ? 'bg-indigo-500/10 border border-indigo-500/30' : 'hover:bg-secondary/50 border border-transparent'
                }`}
              >
                <div className="h-9 w-9 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                  <Hash className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{t('chat.generalChat')}</p>
                  <p className="text-[10px] text-muted-foreground">{t('chat.membersCount', { n: members.length })}</p>
                </div>
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="section-label px-1">{t('chat.directMessages')}</p>
              {filteredOtherMembers.length === 0 ? (
                <p className="text-xs text-muted-foreground px-1">{t('chat.noOtherMembers')}</p>
              ) : (
                filteredOtherMembers.map((m) => {
                  const isSelected = activeTab === 'dm' && selectedDmUser?.user_id === m.user_id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => selectDmUser(m)}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors ${
                        isSelected ? 'bg-indigo-500/10 border border-indigo-500/30' : 'hover:bg-secondary/50 border border-transparent'
                      }`}
                    >
                      <UserAvatar
                        userId={m.user_id}
                        name={m.full_name}
                        src={m.avatar_url}
                        className="h-9 w-9 shrink-0"
                        fallbackClassName="bg-indigo-600 text-white text-xs"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{m.full_name}</p>
                        <PresenceLabel userId={m.user_id} />
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* Chat window */}
        <div
          className={`lg:col-span-8 flex flex-col min-h-0 bg-background ${
            mobileView === 'sidebar' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-3 py-2.5 border-b border-border/60 flex items-center justify-between gap-3 shrink-0 bg-secondary/20">
            <div className="flex items-center gap-3 min-w-0">
              <Button variant="ghost" size="icon" onClick={() => setMobileView('sidebar')} className="lg:hidden h-8 w-8 shrink-0">
                <ArrowLeft className="h-4 w-4" />
              </Button>
              {activeTab === 'group' ? (
                <>
                  <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Hash className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-medium text-sm truncate">{t('chat.generalChat')}</h3>
                    <p className="text-[10px] text-muted-foreground">{t('chat.liveForAll')}</p>
                  </div>
                </>
              ) : (
                <>
                  <UserAvatar
                    userId={selectedDmUser?.user_id}
                    name={selectedDmUser?.full_name}
                    src={selectedDmUser?.avatar_url}
                    className="h-9 w-9 shrink-0"
                    fallbackClassName="bg-indigo-600 text-white text-xs"
                  />
                  <div className="min-w-0">
                    <h3 className="font-medium text-sm truncate">{selectedDmUser?.full_name}</h3>
                    {selectedDmUser?.user_id ? (
                      <PresenceLabel userId={selectedDmUser.user_id} />
                    ) : (
                      <p className="text-[10px] text-muted-foreground">{t('chat.privateMessage')}</p>
                    )}
                  </div>
                </>
              )}
            </div>
            <Badge variant="secondary" className="text-[10px] shrink-0">{t('chat.msgsCount', { n: messages.length })}</Badge>
          </div>


          <div ref={messagesScrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-gradient-to-b from-secondary/15 to-transparent min-h-0">
            {messagesLoading ? (
              <div className="text-center py-16 text-muted-foreground text-sm">{t('chat.loading')}</div>
            ) : messages.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground space-y-2">
                <MessageSquare className="h-8 w-8 mx-auto opacity-40" />
                <p className="text-sm">
                  {activeTab === 'group' ? t('chat.sayHello') : t('chat.startConversation', { name: selectedDmUser?.full_name || '' })}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.sender_id === userProfile?.user_id
                const sender = getSenderProfile(msg.sender_id)

                return (
                  <div key={msg.id} className={`flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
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
                        <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 pl-1 block">
                          {sender?.full_name || t('common.familyMember')}
                        </span>
                      )}

                      <div
                        className={`p-3 rounded-2xl text-[13px] leading-relaxed shadow-sm ${
                          isMe
                            ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-br-md'
                            : 'bg-card border border-border/70 rounded-bl-md'
                        }`}
                      >
                        <ChatMessageContent msg={msg} isMe={isMe} />
                      </div>

                      <div className="flex items-center justify-end gap-1 pr-1">
                        <span className="text-[9px] text-slate-400 font-mono">
                          {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {isMe && <CheckCheck className="h-3 w-3 text-indigo-500" />}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-1.5 border-t border-border/60 flex items-center gap-1 overflow-x-auto shrink-0 bg-secondary/10">
            {['❤️', '👍', '👏', '😂', '🔥', '🎉', '🍕', '🏆'].map((emoji) => (
              <button key={emoji} type="button" onClick={() => addEmoji(emoji)} className="hover:scale-125 transition-transform px-1 text-sm">
                {emoji}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => handleSendMessage(e)} className="p-2.5 border-t border-border/60 flex items-center gap-1.5 shrink-0 min-w-0 bg-background">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void handleImageSelect(e.target.files)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={uploadingMedia || recording}
              onClick={() => imageInputRef.current?.click()}
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg shrink-0"
              title={t('chat.attachImage')}
            >
              {uploadingMedia ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={uploadingMedia || recording}
              onClick={() => setLocationOpen(true)}
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg shrink-0"
              title={t('chat.shareLocation')}
            >
              <MapPin className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={recording ? stopVoiceRecording : startVoiceRecording}
              disabled={uploadingMedia}
              className={`h-9 w-9 sm:h-10 sm:w-10 rounded-lg shrink-0 ${recording ? 'text-rose-500 animate-pulse' : ''}`}
              title={t('chat.voiceNote')}
            >
              {recording ? <StopCircle className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Input
              placeholder={recording ? t('chat.recordingPlaceholder') : activeTab === 'group' ? t('chat.messageFamily') : t('chat.messageUser', { name: selectedDmUser?.full_name?.split(' ')[0] || '' })}
              value={content}
              disabled={recording || uploadingMedia}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 min-w-0 h-9 sm:h-10 rounded-lg text-sm"
            />
            <Button type="submit" disabled={sending || uploadingMedia || recording || !content.trim()} className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 teal-btn-primary rounded-lg gap-1.5 shrink-0 p-0 sm:p-2">
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{t('chat.send')}</span>
            </Button>
          </form>
          <LocationShareDialog
            open={locationOpen}
            onOpenChange={setLocationOpen}
            onShare={(loc) => void handleSendLocation(loc)}
          />
        </div>
        </div>
      </div>
    </PageTransition>
  )
}
