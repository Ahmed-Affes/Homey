'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import {
  Send,
  Mic,
  MessageSquare,
  Sparkles,
  StopCircle,
  Users,
  User,
  Hash,
  Search,
  Pin,
  Smile,
  ArrowLeft,
  Paperclip,
  CheckCheck,
} from 'lucide-react'
import { Message, Profile, Conversation } from '@/types/database'

export default function ChatPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [activeTab, setActiveTab] = useState<'group' | 'dm'>('group')
  const [selectedDmUser, setSelectedDmUser] = useState<Profile | null>(null)

  const [groupConvId, setGroupConvId] = useState<string | null>(null)
  const [activeConvId, setActiveConvId] = useState<string | null>(null)

  const [messages, setMessages] = useState<Message[]>([])
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Mobile View Toggle ('sidebar' | 'chat')
  const [mobileView, setMobileView] = useState<'sidebar' | 'chat'>('sidebar')

  // Voice recording state
  const [recording, setRecording] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!currentHousehold) {
      setLoading(false)
      return
    }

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

        if (cId) {
          setGroupConvId(cId)
          setActiveConvId(cId)
          fetchMessages(cId)
        }
      } catch (err) {
        console.error('Error setting up group chat:', err)
      } finally {
        setLoading(false)
      }
    }

    initGroupChat()
  }, [currentHousehold])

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
        (payload) => {
          const newMsg = payload.new as Message
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
          scrollToBottom()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeConvId])

  async function fetchMessages(cId: string) {
    try {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', cId)
        .order('created_at', { ascending: true })

      if (data) setMessages(data as any)
      scrollToBottom()
    } catch (err) {
      console.error('Error fetching messages:', err)
    }
  }

  const selectGroupChat = () => {
    setActiveTab('group')
    setSelectedDmUser(null)
    if (groupConvId) {
      setActiveConvId(groupConvId)
      fetchMessages(groupConvId)
    }
    setMobileView('chat')
  }

  const selectDmUser = async (targetUser: Profile) => {
    if (!currentHousehold || !userProfile) return
    setActiveTab('dm')
    setSelectedDmUser(targetUser)
    setMobileView('chat')

    try {
      // Find existing private conversation between these 2 users
      const { data: convs } = await supabase
        .from('conversations')
        .select('id')
        .eq('household_id', currentHousehold.id)
        .eq('type', 'private')

      let dmConvId: string | null = null

      if (convs && convs.length > 0) {
        const convIds = convs.map((c) => c.id)
        const { data: parts } = await supabase
          .from('conversation_participants')
          .select('conversation_id, user_id')
          .in('conversation_id', convIds)

        if (parts) {
          for (const cId of convIds) {
            const userIdsInConv = parts.filter((p) => p.conversation_id === cId).map((p) => p.user_id)
            if (userIdsInConv.includes(userProfile.user_id) && userIdsInConv.includes(targetUser.user_id)) {
              dmConvId = cId
              break
            }
          }
        }
      }

      // If no private conversation exists yet, create one
      if (!dmConvId) {
        const { data: newConv } = await supabase
          .from('conversations')
          .insert({
            household_id: currentHousehold.id,
            name: `DM: ${userProfile.full_name} & ${targetUser.full_name}`,
            type: 'private',
          })
          .select('id')
          .single()

        if (newConv) {
          dmConvId = newConv.id
          await supabase.from('conversation_participants').insert([
            { conversation_id: newConv.id, user_id: userProfile.user_id },
            { conversation_id: newConv.id, user_id: targetUser.user_id },
          ])
        }
      }

      if (dmConvId) {
        setActiveConvId(dmConvId)
        fetchMessages(dmConvId)
      }
    } catch (err: any) {
      toast.error('Failed to open private DM')
    }
  }

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)
  }

  const handleSendMessage = async (e?: React.FormEvent, type: 'text' | 'image' | 'audio' = 'text', mediaUrl?: string) => {
    if (e) e.preventDefault()
    if (!content.trim() && type === 'text' && !mediaUrl) return
    if (!activeConvId || !userProfile) return
    setSending(true)

    const textToSend = type === 'text' ? content.trim() : mediaUrl || ''

    try {
      const { data: newMsg, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: activeConvId,
          sender_id: userProfile.user_id,
          content: textToSend,
          type: type,
        })
        .select()
        .single()

      if (error) throw error

      if (newMsg) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev
          return [...prev, newMsg as Message]
        })
      }

      setContent('')
      scrollToBottom()
    } catch (err: any) {
      toast.error(err.message || 'Failed to send message')
    } finally {
      setSending(false)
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

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        const dummyAudioUrl = URL.createObjectURL(audioBlob)
        handleSendMessage(undefined, 'audio', dummyAudioUrl)
        stream.getTracks().forEach((track) => track.stop())
      }

      mediaRecorder.start()
      setRecording(true)
      toast.info('Recording voice note...')
    } catch (err) {
      toast.error('Microphone access denied')
    }
  }

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop()
      setRecording(false)
      toast.success('Voice note sent!')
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
    return <div className="text-center py-16 text-slate-500 font-medium">Loading family messaging studio...</div>
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Studio Header Banner */}
      <div className="studio-panel ambient-glow-bg p-6 border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-white shadow-xl rounded-3xl relative overflow-hidden bg-white/80 dark:bg-slate-900/80">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shadow-inner">
              <MessageSquare className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400">
                  STUDIO MESSAGING
                </span>
                <Badge className="teal-badge text-[9px] uppercase font-black px-2 py-0.5">Live Sync</Badge>
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Family Chat & Private DMs
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <Users className="h-4 w-4 text-indigo-500" />
            <span>{members.length} Household Members</span>
          </div>
        </div>
      </div>

      {/* Main Studio Chat Application Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[680px]">
        {/* Left Channels & DM Sidebar (Visible on Desktop or Mobile Sidebar mode) */}
        <Card
          className={`lg:col-span-4 studio-panel p-4 border-slate-200/80 dark:border-slate-800/80 flex flex-col h-full rounded-3xl shadow-xl bg-white/80 dark:bg-slate-900/80 ${
            mobileView === 'chat' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search Member Bar */}
          <div className="relative mb-4">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search members or channels..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl h-10 text-xs font-medium focus:border-indigo-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-6 pr-1">
            {/* Channels Section */}
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 px-2 block">
                HOUSEHOLD CHANNELS
              </span>
              <div
                onClick={selectGroupChat}
                className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-all border ${
                  activeTab === 'group'
                    ? 'bg-indigo-500/10 dark:bg-indigo-950/50 border-indigo-500/50 text-slate-900 dark:text-white font-extrabold shadow-sm'
                    : 'bg-slate-50/60 dark:bg-slate-950/60 border-slate-200/60 dark:border-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shrink-0 font-black">
                    <Hash className="h-5 w-5" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-extrabold">General Family Chat</span>
                    <span className="text-[10px] text-slate-400 font-medium">All members channel</span>
                  </div>
                </div>
                <Badge className="bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-[9px] font-bold">
                  Group
                </Badge>
              </div>
            </div>

            {/* Private 1-on-1 Direct Messages Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  PRIVATE 1-ON-1 DMS
                </span>
                <span className="text-[10px] font-mono text-indigo-500 dark:text-indigo-400 font-bold">
                  {otherMembers.length} available
                </span>
              </div>

              {filteredOtherMembers.length === 0 ? (
                <p className="text-xs text-slate-400 p-2 font-medium">No other members in household yet.</p>
              ) : (
                filteredOtherMembers.map((m) => {
                  const isSelected = activeTab === 'dm' && selectedDmUser?.user_id === m.user_id
                  return (
                    <div
                      key={m.id}
                      onClick={() => selectDmUser(m)}
                      className={`flex items-center justify-between p-2.5 rounded-2xl cursor-pointer transition-all border ${
                        isSelected
                          ? 'bg-indigo-500/10 dark:bg-indigo-950/50 border-indigo-500/50 text-slate-900 dark:text-white font-extrabold shadow-sm'
                          : 'bg-slate-50/60 dark:bg-slate-950/60 border-slate-200/60 dark:border-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <Avatar className="h-9 w-9 ring-2 ring-indigo-500/20">
                            <AvatarImage src={m.avatar_url || ''} />
                            <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                              {m.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                            </AvatarFallback>
                          </Avatar>
                          <div className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                        </div>

                        <div className="flex flex-col">
                          <span className="text-xs font-extrabold">{m.full_name}</span>
                          <span className="text-[10px] text-indigo-500 dark:text-indigo-400 font-bold capitalize">{m.role}</span>
                        </div>
                      </div>

                      <User className="h-4 w-4 text-slate-400" />
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </Card>

        {/* Right Active Chat Window (Visible on Desktop or Mobile Chat mode) */}
        <Card
          className={`lg:col-span-8 studio-panel p-0 border-slate-200/80 dark:border-slate-800/80 flex flex-col h-full overflow-hidden rounded-3xl shadow-2xl bg-white/80 dark:bg-slate-900/80 ${
            mobileView === 'sidebar' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Active Chat Header Bar */}
          <div className="p-4 bg-slate-100/90 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileView('sidebar')}
                className="lg:hidden h-8 w-8 text-slate-500 rounded-xl"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>

              {activeTab === 'group' ? (
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black shadow-md shadow-indigo-500/20">
                    <Hash className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">General Family Chat</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Synced live for all household members</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 ring-2 ring-indigo-500/30">
                    <AvatarImage src={selectedDmUser?.avatar_url || ''} />
                    <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                      {selectedDmUser?.full_name?.slice(0, 2).toUpperCase() || 'DM'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{selectedDmUser?.full_name}</h3>
                    <p className="text-[11px] text-emerald-500 font-bold flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> Private 1-on-1 Direct Message
                    </p>
                  </div>
                </div>
              )}
            </div>

            <Badge className="teal-badge text-xs px-3 py-1 font-bold">
              {messages.length} Messages
            </Badge>
          </div>

          {/* Pinned Household Announcement Box (Group mode only) */}
          {activeTab === 'group' && (
            <div className="px-4 py-2 bg-amber-500/10 dark:bg-amber-950/30 border-b border-amber-500/20 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 font-medium">
              <Pin className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span className="truncate">Announcement: Don&apos;t forget trash pickup on Tuesday night! 🧹</span>
            </div>
          )}

          {/* Messages Scroll Area */}
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/50 dark:bg-slate-950/50">
            {messages.length === 0 ? (
              <div className="text-center py-20 text-slate-500 space-y-2">
                <MessageSquare className="h-10 w-10 mx-auto text-slate-400 dark:text-slate-600" />
                <p className="text-sm font-medium">
                  {activeTab === 'group'
                    ? 'No messages in General Chat yet. Say hello!'
                    : `No private messages with ${selectedDmUser?.full_name} yet. Send a note!`}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.sender_id === userProfile?.user_id
                const sender = getSenderProfile(msg.sender_id)

                return (
                  <div key={msg.id} className={`flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    {!isMe && (
                      <Avatar className="h-8 w-8 shrink-0 ring-2 ring-indigo-500/20">
                        <AvatarImage src={sender?.avatar_url || ''} />
                        <AvatarFallback className="bg-indigo-600 text-white text-[10px] font-bold">
                          {sender?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                        </AvatarFallback>
                      </Avatar>
                    )}

                    <div className="space-y-1 max-w-[80%] sm:max-w-[70%]">
                      {!isMe && (
                        <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 pl-1 block">
                          {sender?.full_name || 'Family Member'}
                        </span>
                      )}

                      <div
                        className={`p-3.5 rounded-2xl text-xs font-medium leading-relaxed shadow-sm ${
                          isMe
                            ? 'teal-btn-primary text-white rounded-br-none'
                            : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-none'
                        }`}
                      >
                        {msg.type === 'audio' || msg.message_type === 'audio' ? (
                          <div className="flex items-center gap-2">
                            <Mic className="h-4 w-4 text-amber-300 animate-pulse" />
                            <audio controls src={msg.content || undefined} className="h-7 w-48 max-w-full" />
                          </div>
                        ) : (
                          msg.content
                        )}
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

          {/* Quick Emoji Bar */}
          <div className="px-4 py-2 bg-slate-100/80 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-sm">
            {['❤️', '👍', '👏', '😂', '🔥', '🎉', '🍕', '🏆'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => addEmoji(emoji)}
                className="hover:scale-125 transition-transform px-1.5 py-0.5 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Message Input Footer */}
          <form onSubmit={(e) => handleSendMessage(e, 'text')} className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={recording ? stopVoiceRecording : startVoiceRecording}
              className={`h-11 w-11 rounded-2xl shrink-0 ${recording ? 'text-rose-500 animate-pulse' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
            >
              {recording ? <StopCircle className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>

            <Input
              placeholder={recording ? 'Recording voice note... Click stop to send' : `Message ${activeTab === 'group' ? 'General Family Chat' : selectedDmUser?.full_name || ''}...`}
              value={content}
              disabled={recording}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl h-11 text-xs sm:text-sm font-medium focus:border-indigo-500"
            />

            <Button
              type="submit"
              disabled={sending || (!content.trim() && !recording)}
              className="h-11 px-5 teal-btn-primary font-extrabold rounded-2xl gap-1.5 shrink-0 text-xs sm:text-sm shadow-md"
            >
              <Send className="h-4 w-4" /> Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
