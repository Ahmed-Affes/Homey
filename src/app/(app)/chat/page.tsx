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
} from 'lucide-react'
import { Message, Profile } from '@/types/database'

export default function ChatPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [messages, setMessages] = useState<Message[]>([])
  const [content, setContent] = useState('')
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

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

    async function setupChat() {
      try {
        const { data: conv, error: convErr } = await supabase
          .from('conversations')
          .select('id')
          .eq('household_id', currentHousehold!.id)
          .eq('type', 'group')
          .maybeSingle()

        let cId = conv?.id
        if (!cId) {
          const { data: newConv, error: createErr } = await supabase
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
          setConversationId(cId)
          fetchMessages(cId)
        }
      } catch (err) {
        console.error('Error setting up chat:', err)
      } finally {
        setLoading(false)
      }
    }

    setupChat()
  }, [currentHousehold])

  useEffect(() => {
    if (!conversationId) return

    const channel = supabase
      .channel(`chat_${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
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
  }, [conversationId])

  async function fetchMessages(cId: string) {
    try {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', cId)
        .order('created_at', { ascending: true })

      if (data) {
        setMessages(data as any)
      }
      scrollToBottom()
    } catch (err) {
      console.error('Error fetching messages:', err)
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
    if (!conversationId || !userProfile) return
    setSending(true)

    const textToSend = type === 'text' ? content.trim() : mediaUrl || ''

    try {
      const { data: newMsg, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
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

  if (loading) {
    return <div className="text-center py-16 text-slate-500 font-medium">Loading family chat...</div>
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-fade-in-up">
      {/* Top Banner Studio Panel */}
      <div className="studio-panel ambient-glow-bg p-4 sm:p-6 flex items-center justify-between gap-4 relative overflow-hidden bg-white/80 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Family Chat</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Real-time household group messaging & voice notes</p>
          </div>
        </div>

        <span className="teal-badge text-xs px-3 py-1 font-extrabold flex items-center gap-1">
          <Sparkles className="h-3.5 w-3.5 animate-pulse" /> Live Sync
        </span>
      </div>

      {/* Main Chat Interface */}
      <Card className="studio-panel p-0 border-slate-200/80 dark:border-slate-800/80 flex flex-col h-[600px] overflow-hidden rounded-3xl shadow-2xl bg-white/80 dark:bg-slate-900/80">
        {/* Messages Scroll Area */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/50 dark:bg-slate-950/50">
          {messages.length === 0 ? (
            <div className="text-center py-20 text-slate-500 space-y-2">
              <MessageSquare className="h-10 w-10 mx-auto text-slate-400 dark:text-slate-600" />
              <p className="text-sm font-medium">No messages in General Chat yet. Say hello!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.sender_id === userProfile?.user_id
              const sender = getSenderProfile(msg.sender_id)

              return (
                <div key={msg.id} className={`flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
                  {!isMe && (
                    <Avatar className="h-8 w-8 shrink-0 ring-2 ring-teal-500/20">
                      <AvatarImage src={sender?.avatar_url || ''} />
                      <AvatarFallback className="bg-teal-600 text-white text-[10px] font-bold">
                        {sender?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                      </AvatarFallback>
                    </Avatar>
                  )}

                  <div className={`space-y-1 max-w-[80%] sm:max-w-[70%]`}>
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

                    <span className="text-[9px] text-slate-400 font-mono text-right block pr-1">
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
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
              className="hover:scale-125 transition-transform px-1.5 py-0.5"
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
            placeholder={recording ? 'Recording voice note... Click stop to send' : 'Type a message...'}
            value={content}
            disabled={recording}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl h-11 text-xs sm:text-sm font-medium focus:border-teal-500"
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
  )
}
