'use client'

import React, { useEffect, useState, useRef, useCallback } from 'react'
import { decryptForWorkspace, encryptForWorkspace } from '@/lib/encryption'
import { useTeamStore } from '@/store/useTeamStore'
// NOTE: useTeamChat is intentionally NOT imported here.
// The parent WorkspaceClient.tsx already subscribes to team-chat:{workspaceId}.
// A second subscription with teamKey=null was causing incoming messages to be
// enqueued for decryption that never completed, preventing real-time delivery.
import { createClient } from '@/lib/supabase/client'
import { Send, Image as ImageIcon, CheckCircle2, Bot, Lock, BarChart3, CalendarPlus } from 'lucide-react'
import type { WorkspaceChatProps } from './types'
import { cn } from '@/lib/utils/cn'
import { PollMessage } from './PollMessage'
import { EventMessage } from './EventMessage'
import { CreatePollModal } from './CreatePollModal'
import { CreateEventModal } from './CreateEventModal'
import { formatChatHeader } from '@/lib/utils/formatDate'

export function WorkspaceChat({ workspace, currentUserId, members }: WorkspaceChatProps) {
  const [inputText, setInputText] = useState('')
  const [decryptedCache, setDecryptedCache] = useState<Record<string, string>>({})
  const [isMessagesLoading, setMessagesLoading] = useState(false)
  const [isPollModalOpen, setPollModalOpen] = useState(false)
  const [isEventModalOpen, setEventModalOpen] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { messages, setMessages } = useTeamStore()

  // Typing indicator is a no-op here — the real subscription lives in
  // WorkspaceClient.tsx which passes the correct teamKey for decryption.
  const sendTypingIndicator = useCallback((_name: string) => {}, [])

  // 1. Initial fetch of history
  useEffect(() => {
    let active = true

    async function loadHistory() {
      if (!active) return
      setMessagesLoading(true)
      try {
        const res = await fetch(`/api/messages/${workspace.id}?limit=50`)
        if (!res.ok) throw new Error('Failed to load messages')
        const data = await res.json()
        
        const mappedMessages = (data.messages ?? []).map((m: any) => ({
          ...m,
          sender: m.users || m.sender || { id: m.sender_id, full_name: 'Unknown', avatar_url: null }
        }))
        
        if (active) setMessages(workspace.id, mappedMessages)
      } catch (err) {
        console.error(err)
      } finally {
        if (active) setMessagesLoading(false)
      }
    }
    loadHistory()

    return () => { active = false }
  }, [workspace.id, setMessages, setMessagesLoading])

  // 2. Auto-scroll
  useEffect(() => {
    const timer = setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)
    return () => clearTimeout(timer)
  }, [messages[workspace.id]?.length])

  // 3. Decrypt all messages missing from local cache
  useEffect(() => {
    let active = true

    const decryptMissing = async () => {
      let changed = false
      const newCache = { ...decryptedCache }
      
      const workspaceMessages = messages[workspace.id] || []
      for (const m of workspaceMessages) {
        if (m.is_encrypted && m.content && !newCache[m.id]) {
           const pt = await decryptForWorkspace(m.content, workspace.id)
           if (pt) {
             newCache[m.id] = pt
             changed = true
           } else {
             newCache[m.id] = '[Unable to decrypt]'
             changed = true
           }
        }
      }
      
      if (active && changed) {
        setDecryptedCache(prev => ({ ...prev, ...newCache }))
      }
    }

    decryptMissing()

    return () => { active = false }
  }, [messages, workspace.id]) // Intentionally not including decryptedCache

  // 4. Send Message
  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    
    const text = inputText.trim()
    if (!text) return

    setInputText('')
    sendTypingIndicator('') // stop typing

    // Encrypt
    const ciphertext = await encryptForWorkspace(text, workspace.id)
    const supabase = createClient()
    
    // Insert DB
    // Supabase will broadcast it back to everyone, including sender (handled by useTeamChat)
    await supabase.from('messages').insert({
      workspace_id: workspace.id,
      sender_id: currentUserId,
      content: ciphertext,
      is_encrypted: true,
    })
  }

  // Build a lookup for member data to safely get avatars/names
  const myRole = members.find(m => m.users.id === currentUserId)?.role || 'member'
  const isOwner = myRole === 'owner'

  const memberMap = new Map(members.map(m => [m.users.id, m.users]))

  return (
    <div className="flex-1 flex flex-col bg-[#0d0d0f] h-full relative">
      
      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
        
        {isMessagesLoading && (!messages[workspace.id] || messages[workspace.id].length === 0) && (
          <div className="flex justify-center py-10">
            <span className="w-6 h-6 border-4 border-white/20 border-t-white/80 rounded-full animate-spin" />
          </div>
        )}

        {(() => {
          let lastDateLabel = ''
          
          return (messages[workspace.id] || []).map((m) => {
            const isMe = m.sender_id === currentUserId
            const sender = memberMap.get(m.sender_id) || m.sender
            
            const currentDateLabel = formatChatHeader(m.created_at)
            const showDateHeader = currentDateLabel !== lastDateLabel
            lastDateLabel = currentDateLabel

            let displayContent = m.content
            if (m.is_encrypted) {
              displayContent = decryptedCache[m.id] || 'Decrypting...'
            }

            return (
              <React.Fragment key={m.id}>
                {showDateHeader && (
                  <div className="flex items-center justify-center my-8 gap-4 px-4 overflow-hidden">
                    <div className="h-[1px] flex-1 bg-white/5 shadow-[0_1px_2px_rgba(255,255,255,0.02)]" />
                    <span className="text-[11px] font-bold font-mona text-white/20 uppercase tracking-[0.2em] whitespace-nowrap bg-[#1b1b20]/50 px-3 py-1 rounded-full border border-white/5 shadow-[inset_0_0_10px_rgba(0,0,0,0.5)]">
                      {currentDateLabel}
                    </span>
                    <div className="h-[1px] flex-1 bg-white/5 shadow-[0_1px_2px_rgba(255,255,255,0.02)]" />
                  </div>
                )}
                
                <div className={cn("flex flex-col max-w-[75%]", isMe ? "ml-auto items-end" : "items-start")}>
              {/* Sender Name (if not me) */}
              {!isMe && (
                <span className="text-[11px] text-white/40 mb-1 ml-1 font-mona flex items-center gap-1">
                  {sender?.full_name || 'Unknown User'}
                </span>
              )}
              
              <div 
                className={cn(
                  "px-4 py-3 text-[14px] font-mona leading-relaxed relative group transition-all duration-300",
                  isMe ? "bg-gradient-to-br from-purple-600 to-indigo-900 border border-purple-400/30 text-white rounded-2xl rounded-tr-sm shadow-[4px_4px_12px_rgba(147,51,234,0.2)]" : "bg-[#1b1b20] border border-white/5 text-white/90 rounded-2xl rounded-tl-sm shadow-[4px_4px_10px_rgba(0,0,0,0.5),-4px_-4px_10px_rgba(255,255,255,0.01)]"
                )}
              >
                {/* Checkmark for Encrypted Sent msg */}
                {isMe && m.is_encrypted && (
                  <span className="absolute -left-6 bottom-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  </span>
                )}
                
                {displayContent}

                {/* Poll / Event Special Rendering */}
                {m.message_type === 'poll' && (
                  <PollMessage 
                    messageId={m.id} 
                    workspaceId={workspace.id} 
                    currentUserId={currentUserId} 
                  />
                )}
                {m.message_type === 'event' && (
                  <EventMessage 
                    messageId={m.id} 
                    workspaceId={workspace.id} 
                    currentUserId={currentUserId} 
                  />
                )}
              </div>
              <span className="text-[10px] text-white/20 mt-1 mr-1 font-mona">
                {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </React.Fragment>
        )
      })})()}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-[#1b1b20] border-t border-white/5 relative z-10 w-full shrink-0">
        <form onSubmit={handleSend} className="max-w-4xl mx-auto relative flex items-center">
          
          <button type="button" className="absolute left-3 p-1.5 text-white/30 hover:text-white/60 transition-colors">
            <ImageIcon className="w-5 h-5" />
          </button>
          
          <input 
            type="text"
            className="w-full bg-[#1b1b20] border border-white/5 rounded-full py-3.5 pl-12 pr-28 text-sm font-mona text-white placeholder-white/20 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all"
            placeholder="Type an encrypted message..."
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value)
              if (e.target.value.length > 0) sendTypingIndicator('Someone')
              else sendTypingIndicator('')
            }}
          />

          <div className="absolute right-2 flex items-center gap-1">
            {isOwner && (
              <>
                <button 
                  type="button" 
                  onClick={() => setPollModalOpen(true)}
                  className="p-1.5 text-white/30 hover:text-purple-400 transition-colors" 
                  title="Create Poll"
                >
                  <BarChart3 className="w-5 h-5" />
                </button>
                <button 
                  type="button" 
                  onClick={() => setEventModalOpen(true)}
                  className="p-1.5 text-white/30 hover:text-indigo-400 transition-colors" 
                  title="Schedule Event"
                >
                  <CalendarPlus className="w-5 h-5" />
                </button>
              </>
            )}
            <button type="button" className="p-1.5 text-white/30 hover:text-purple-400 transition-colors" title="Ask AI Logic">
               <Bot className="w-5 h-5" />
            </button>
            <button 
              type="submit" 
              disabled={!inputText.trim()}
              className="p-1.5 w-8 h-8 flex items-center justify-center bg-purple-600 rounded-full text-white hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_0_15px_rgba(147,51,234,0.3)] hover:shadow-[0_0_20px_rgba(147,51,234,0.5)]"
            >
              <Send className="w-4 h-4 ml-0.5" />
            </button>
          </div>
        </form>
        <div className="text-center mt-3 mb-1">
          <span className="text-[10px] text-white/20 font-mona tracking-widest uppercase flex flex-row items-center justify-center gap-1">
            <Lock className="w-3 h-3 text-white/10" /> Protected by End-to-End Encryption
          </span>
        </div>
      </div>

      <CreatePollModal 
        isOpen={isPollModalOpen} 
        onClose={() => setPollModalOpen(false)} 
        workspaceId={workspace.id} 
      />
      <CreateEventModal 
        isOpen={isEventModalOpen} 
        onClose={() => setEventModalOpen(false)} 
        workspaceId={workspace.id} 
      />
      
    </div>
  )
}

