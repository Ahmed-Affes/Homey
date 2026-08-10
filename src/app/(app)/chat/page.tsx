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
import { Send, Image as ImageIcon, MessageSquare, Users, User, Smile, Paperclip } from 'lucide-react'
import { Message, Conversation, Profile } from '@/types/database'

export default function ChatPage() {
  const supabase = createClient()
  const { currentHousehold, userProfile, members } = useHouseholdStore()

  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessageText, setNewMessageText] = useState('')
  const [loading, setLoading] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Ensure default group conversation exists
  useEffect(() => {
    if (!currentHousehold) return

    async function initGroupChat() {
      try {
        let { data: conv } = await supabase
          .from('conversations')
          .select('*')
          .eq('household_id', currentHousehold!.id)
          .eq('type', 'group')
          .single()

        if (!conv) {
          const { data: newConv } = await supabase
            .from('conversations')
            .insert({
              household_id: currentHousehold!.id,
              type: 'group',
              name: 'Family Group Chat',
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

    initGroupChat()
  }, [currentHousehold])

  // Load messages & subscribe to Supabase Realtime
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

    // Subscribe to realtime inserts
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
          // Fetch sender profile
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessageText.trim() || !activeConversation || !userProfile) return

    const textToSend = newMessageText.trim()
    setNewMessageText('')

    // Optimistic UI push
    const optimisticMessage: Message = {
      id: crypto.randomUUID(),
      conversation_id: activeConversation.id,
      sender_id: userProfile.user_id,
      content: textToSend,
      type: 'text',
      file_url: null,
      reply_to: null,
      created_at: new Date().toISOString(),
      sender_profile: userProfile,
    }

    setMessages((prev) => [...prev, optimisticMessage])
    setTimeout(scrollToBottom, 100)

    try {
      const { error } = await supabase.from('messages').insert({
        conversation_id: activeConversation.id,
        sender_id: userProfile.user_id,
        content: textToSend,
        type: 'text',
      })

      if (error) {
        toast.error('Failed to send message')
      }
    } catch (err: any) {
      toast.error(err.message || 'Error sending message')
    }
  }

  if (!currentHousehold) {
    return (
      <div className="text-center py-12 text-slate-400">
        Please create or join a household first.
      </div>
    )
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col md:flex-row gap-6">
      {/* Sidebar Channel List */}
      <Card className="w-full md:w-72 bg-slate-900/90 border-slate-800 p-4 flex flex-col gap-4 rounded-2xl">
        <div className="flex items-center gap-2 px-2">
          <MessageSquare className="h-5 w-5 text-indigo-400" />
          <h2 className="font-bold text-lg text-white">Family Channels</h2>
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto">
          <button
            onClick={() => setActiveConversation(activeConversation)}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-indigo-950/60 border border-indigo-500/30 text-left transition-all"
          >
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
              <Users className="h-4 w-4" />
            </div>
            <div className="flex flex-col truncate">
              <span className="text-sm font-semibold text-white">Family Group</span>
              <span className="text-[11px] text-slate-400">All household members</span>
            </div>
          </button>
        </div>
      </Card>

      {/* Main Message Thread */}
      <Card className="flex-1 bg-slate-900/90 border-slate-800 flex flex-col rounded-2xl overflow-hidden shadow-2xl">
        {/* Chat Header */}
        <div className="p-4 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Family Group Chat</h3>
              <p className="text-xs text-slate-400">{members.length} members in this channel</p>
            </div>
          </div>
        </div>

        {/* Message Container */}
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {messages.map((msg) => {
            const isMe = msg.sender_id === userProfile?.user_id
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 max-w-[80%] ${isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
              >
                <Avatar className="h-8 w-8 mt-1">
                  <AvatarImage src={msg.sender_profile?.avatar_url || ''} />
                  <AvatarFallback className="bg-indigo-600 text-white font-bold text-xs">
                    {msg.sender_profile?.full_name?.slice(0, 2).toUpperCase() || 'FM'}
                  </AvatarFallback>
                </Avatar>

                <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <span className="text-[11px] font-semibold text-slate-400 mb-1 px-1">
                    {msg.sender_profile?.full_name || 'Member'}
                  </span>
                  <div
                    className={`p-3 rounded-2xl text-sm leading-relaxed ${
                      isMe
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-tr-none shadow-lg shadow-indigo-600/20'
                        : 'bg-slate-950 text-slate-100 border border-slate-800 rounded-tl-none'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 px-1">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            )
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input Footer */}
        <form onSubmit={handleSendMessage} className="p-3 bg-slate-950/60 border-t border-slate-800 flex items-center gap-2">
          <Input
            placeholder="Type a message to your family..."
            value={newMessageText}
            onChange={(e) => setNewMessageText(e.target.value)}
            className="bg-slate-900 border-slate-800 text-white placeholder:text-slate-500 rounded-xl focus:border-indigo-500"
          />
          <Button
            type="submit"
            className="h-10 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  )
}
