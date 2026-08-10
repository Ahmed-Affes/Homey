'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useHouseholdStore } from '@/lib/store/useHouseholdStore'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import {
  Send,
  Image as ImageIcon,
  MessageSquare,
  Users,
  Mic,
  MicOff,
  Paperclip,
  X,
  Play,
  Pause,
  Megaphone,
  CheckSquare,
  Sparkles,
} from 'lucide-react'
import { Message, Conversation } from '@/types/database'

const CHANNELS = [
  { id: 'general', name: 'General Family Chat', icon: Users, desc: 'All household members' },
  { id: 'chores', name: 'Chores & Updates', icon: CheckSquare, desc: 'Task coordination' },
  { id: 'announcements', name: 'Announcements', icon: Megaphone, desc: 'Important notices' },
]

export default function ChatPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [activeChannel, setActiveChannel] = useState(CHANNELS[0].id)
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessageText, setNewMessageText] = useState('')
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Init channel conversation
  useEffect(() => {
    if (!currentHousehold) return

    async function initChannel() {
      try {
        let { data: conv } = await supabase
          .from('conversations')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .eq('type', activeChannel)
          .single()

        if (!conv) {
          const channelMeta = CHANNELS.find((c) => c.id === activeChannel)
          const { data: newConv } = await supabase
            .from('conversations')
            .insert({
              household_id: currentHousehold!.id,
              type: activeChannel as any,
              name: channelMeta?.name || 'Family Chat',
            })
            .select()
            .single()

          conv = newConv
        }

        if (conv) setActiveConversation(conv)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    initChannel()
  }, [currentHousehold, activeChannel])

  // Subscribe to messages
  useEffect(() => {
    if (!activeConversation) return

    async function loadMessages() {
      const { data } = await supabase
        .from('messages')
        .select('*, sender_profile:profiles!messages_sender_id_fkey(*)')
        .eq('conversation_id', activeConversation!.id)
        .order('created_at', { ascending: true })

      if (data) setMessages(data)
      setTimeout(scrollToBottom, 100)
    }

    loadMessages()

    const channel = supabase
      .channel(`chat:${activeConversation.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConversation.id}`,
        },
        async (payload) => {
          const newMsg = payload.new as Message
          if (newMsg.sender_id) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('*')
              .eq('user_id', newMsg.sender_id)
              .single()
            if (profile) newMsg.sender_profile = profile
          }
          setMessages((prev) => [...prev, newMsg])
          setTimeout(scrollToBottom, 100)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeConversation])

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedImage(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        const audioUrl = URL.createObjectURL(audioBlob)
        await sendMediaMessage(audioUrl, 'audio', `Voice Note (${recordingTime}s)`)
        stream.getTracks().forEach((t) => t.stop())
      }

      mediaRecorder.start()
      setIsRecording(true)
      setRecordingTime(0)
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1)
      }, 1000)
    } catch (err) {
      toast.error('Microphone access required for voice notes')
    }
  }

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
    }
  }

  const sendMediaMessage = async (fileUrl: string, type: 'image' | 'audio', contentText: string) => {
    if (!activeConversation || !userProfile) return

    const optimisticMessage: Message = {
      id: crypto.randomUUID(),
      conversation_id: activeConversation.id,
      sender_id: userProfile.user_id,
      content: contentText,
      type: type as any,
      file_url: fileUrl,
      reply_to: null,
      created_at: new Date().toISOString(),
      sender_profile: userProfile,
    }

    setMessages((prev) => [...prev, optimisticMessage])
    setTimeout(scrollToBottom, 100)

    await supabase.from('messages').insert({
      conversation_id: activeConversation.id,
      sender_id: userProfile.user_id,
      content: contentText,
      type: type as any,
      file_url: fileUrl,
    })
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!newMessageText.trim() && !selectedImage) || !activeConversation || !userProfile) return

    let fileUrl = imagePreview
    let messageType: 'text' | 'image' = selectedImage ? 'image' : 'text'
    const textToSend = newMessageText.trim() || (selectedImage ? 'Shared an image' : '')

    setNewMessageText('')
    setSelectedImage(null)
    setImagePreview(null)

    const optimisticMessage: Message = {
      id: crypto.randomUUID(),
      conversation_id: activeConversation.id,
      sender_id: userProfile.user_id,
      content: textToSend,
      type: messageType,
      file_url: fileUrl,
      reply_to: null,
      created_at: new Date().toISOString(),
      sender_profile: userProfile,
    }

    setMessages((prev) => [...prev, optimisticMessage])
    setTimeout(scrollToBottom, 100)

    try {
      await supabase.from('messages').insert({
        conversation_id: activeConversation.id,
        sender_id: userProfile.user_id,
        content: textToSend,
        type: messageType,
        file_url: fileUrl,
      })
    } catch (err: any) {
      toast.error(err.message || 'Error sending message')
    }
  }

  const addQuickEmoji = (emoji: string) => {
    setNewMessageText((prev) => prev + emoji)
  }

  if (!currentHousehold) {
    return <div className="text-center py-12 text-slate-400">Please create or join a household first.</div>
  }

  return (
    <div className="h-[calc(100vh-9rem)] flex flex-col md:flex-row gap-6 max-w-6xl mx-auto">
      {/* Sidebar Channel Selector */}
      <Card className="w-full md:w-72 clay-card p-4 flex flex-col gap-4 border-slate-800 shrink-0">
        <div className="flex items-center gap-2 px-2">
          <MessageSquare className="h-5 w-5 text-indigo-400" />
          <h2 className="font-extrabold text-lg text-white">Family Chat Hub</h2>
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto">
          {CHANNELS.map((ch) => {
            const isActive = activeChannel === ch.id
            const Icon = ch.icon
            return (
              <button
                key={ch.id}
                onClick={() => setActiveChannel(ch.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all text-left border ${
                  isActive
                    ? 'bg-indigo-600/30 border-indigo-500 text-white font-extrabold shadow-lg shadow-indigo-600/20'
                    : 'bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="h-9 w-9 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold clay-pill shrink-0">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="flex flex-col truncate">
                  <span className="text-xs font-bold truncate">{ch.name}</span>
                  <span className="text-[10px] text-slate-400 font-medium">{ch.desc}</span>
                </div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Main Message Thread */}
      <Card className="flex-1 clay-card border-slate-800 flex flex-col overflow-hidden shadow-2xl">
        {/* Chat Header */}
        <div className="p-4 bg-slate-950/70 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold clay-pill">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">
                {CHANNELS.find((c) => c.id === activeChannel)?.name || 'Family Group'}
              </h3>
              <p className="text-xs text-slate-400 font-medium">{members.length} household members active</p>
            </div>
          </div>
        </div>

        {/* Messages List Container */}
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {messages.map((msg) => {
            const isMe = msg.sender_id === userProfile?.user_id
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 max-w-[85%] ${isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
              >
                <Avatar className="h-8 w-8 mt-1 clay-pill shrink-0">
                  <AvatarImage src={msg.sender_profile?.avatar_url || ''} />
                  <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                    {msg.sender_profile?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                  </AvatarFallback>
                </Avatar>

                <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <span className="text-[11px] font-bold text-slate-400 mb-1 px-1">
                    {msg.sender_profile?.full_name || 'Member'}
                  </span>

                  <div
                    className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                      isMe
                        ? 'clay-btn-primary text-white rounded-tr-none shadow-lg shadow-indigo-600/20 font-medium'
                        : 'clay-card bg-slate-950/80 text-slate-100 border border-slate-800 rounded-tl-none font-medium'
                    }`}
                  >
                    {msg.type === 'image' && msg.file_url && (
                      <img src={msg.file_url} alt="Attachment" className="max-w-xs max-h-60 rounded-xl mb-2 object-cover border border-slate-800" />
                    )}

                    {msg.type === 'audio' && msg.file_url && (
                      <audio controls src={msg.file_url} className="mb-1 max-w-xs rounded-xl" />
                    )}

                    <span>{msg.content}</span>
                  </div>

                  <span className="text-[10px] text-slate-500 font-medium mt-1 px-1">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            )
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Attachment Preview Bar */}
        {imagePreview && (
          <div className="px-4 py-2 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src={imagePreview} alt="Preview" className="h-12 w-12 rounded-xl object-cover border border-indigo-500" />
              <span className="text-xs text-slate-300 font-bold">{selectedImage?.name}</span>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                setSelectedImage(null)
                setImagePreview(null)
              }}
              className="h-7 w-7 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Quick Emoji Bar */}
        <div className="px-3 py-1.5 bg-slate-950/60 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto">
          {['👍', '❤️', '😂', '🎉', '🔥', '👏', '🙌'].map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => addQuickEmoji(emoji)}
              className="px-2 py-1 text-sm rounded-lg hover:bg-slate-900/80 transition-colors"
            >
              {emoji}
            </button>
          ))}
        </div>

        {/* Footer Input Controls */}
        <form onSubmit={handleSendMessage} className="p-3 bg-slate-950/80 border-t border-slate-800 flex items-center gap-2">
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleSelectImage}
            className="hidden"
          />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            className="h-10 w-10 text-slate-400 hover:text-indigo-400 hover:bg-slate-900 rounded-xl shrink-0"
            title="Attach image"
          >
            <Paperclip className="h-5 w-5" />
          </Button>

          {isRecording ? (
            <Button
              type="button"
              onClick={handleStopRecording}
              className="bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl h-10 px-4 flex items-center gap-2 animate-pulse"
            >
              <MicOff className="h-4 w-4" /> Stop ({recordingTime}s)
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleStartRecording}
              className="h-10 w-10 text-slate-400 hover:text-purple-400 hover:bg-slate-900 rounded-xl shrink-0"
              title="Record voice note"
            >
              <Mic className="h-5 w-5" />
            </Button>
          )}

          <Input
            placeholder="Type a message..."
            value={newMessageText}
            onChange={(e) => setNewMessageText(e.target.value)}
            className="bg-slate-900/90 border-slate-800 text-white placeholder:text-slate-500 rounded-xl h-11 focus:border-indigo-500 font-medium text-xs sm:text-sm"
          />

          <Button
            type="submit"
            className="h-11 px-5 clay-btn-primary text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  )
}
