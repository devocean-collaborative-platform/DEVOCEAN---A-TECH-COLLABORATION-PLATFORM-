'use client'

import React, { useEffect, useState, useRef } from 'react'

import { decryptForWorkspace, encryptForWorkspace } from '@/lib/encryption'
import { deriveTeamKey } from '@/lib/encryption/keyDerive'
import { decryptMessage } from '@/lib/encryption/crypto'
import { getEncryptionSalt } from '@/app/actions/encryption'
import { useTeamStore } from '@/store/useTeamStore'
import { Send, Image as ImageIcon, CheckCircle2, Bot, Lock, BarChart3, CalendarPlus, Reply, X, Copy, MoreHorizontal, Edit2, Trash2 } from 'lucide-react'
import type { WorkspaceChatProps } from './types'
import { cn } from '@/lib/utils/cn'
import { PollMessage } from './PollMessage'
import { EventMessage } from './EventMessage'
import { CreatePollModal } from './CreatePollModal'
import { CreateEventModal } from './CreateEventModal'
import { CreateCodeReviewModal } from './CreateCodeReviewModal'
import { CodeReviewRequestCard } from './CodeReviewRequestCard'
import { formatChatHeader } from '@/lib/utils/formatDate'
import { useTeamChat } from '@/lib/realtime/useTeamChat'
import { sendMessageAction } from '@/app/actions/chat'
import { toast } from 'sonner'

export function WorkspaceChat({ workspace, currentUserId, members, isBlocked = false }: WorkspaceChatProps) {

  const [inputText, setInputText] = useState('')
  const [isMessagesLoading, setMessagesLoading] = useState(false)
  const [isPollModalOpen, setPollModalOpen] = useState(false)
  const [isEventModalOpen, setEventModalOpen] = useState(false)
  const [isCodeReviewModalOpen, setCodeReviewModalOpen] = useState(false)
  const [replyingTo, setReplyingTo] = useState<any>(null)
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [activeMessageOptions, setActiveMessageOptions] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null)
  const [teamKey, setTeamKey] = useState<CryptoKey | null>(null)
  const [encryptionSalt, setEncryptionSalt] = useState<string | null>(null)
  const attemptedDecryptionRefs = useRef<Set<string>>(new Set())

  const handlePointerDown = (msgId: string) => {
    longPressTimerRef.current = setTimeout(() => {
      setActiveMessageOptions(msgId)
    }, 500)
  }
  const handlePointerUp = () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
  }

  const { messages, setMessages, appendMessage } = useTeamStore()
  
  // 0. Derive Key
  useEffect(() => {
    async function initKey() {
      try {
        const salt = await getEncryptionSalt()
        setEncryptionSalt(salt)
        const key = await deriveTeamKey(workspace.id, salt)
        setTeamKey(key)
      } catch (err) {
        console.error('Failed to derive team key:', err)
      }
    }
    initKey()
  }, [workspace.id])

  // 1. Enable Real-Time
  const { sendTypingIndicator, broadcastMessage } = useTeamChat({
    workspaceId: workspace.id,
    currentUserId: currentUserId,
    teamKey
  })

  // 2. Initial fetch of history
  useEffect(() => {
    let active = true

    async function loadHistory() {
      if (!workspace.id) return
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
        console.error('Failed to load chat history:', err)
      } finally {
        if (active) setMessagesLoading(false)
      }
    }

    loadHistory()
    return () => { active = false }
  }, [workspace.id, setMessages])

  // 2b. Decrypt loaded history when key is available
  useEffect(() => {
    if (!teamKey || !workspace.id || !messages[workspace.id]) return

    let active = true
    const decryptHistory = async () => {
      const msgs = messages[workspace.id]
      const toDecrypt = msgs.filter(m => 
        m.is_encrypted && 
        !m.decryptedContent && 
        !m.is_system_message && 
        !attemptedDecryptionRefs.current.has(m.id)
      )
      
      if (toDecrypt.length === 0) return

      toDecrypt.forEach(m => attemptedDecryptionRefs.current.add(m.id))

      const updatedMsgs = await Promise.all(
        msgs.map(async (m) => {
          if (toDecrypt.some(d => d.id === m.id)) {
            const plaintext = await decryptMessage(m.content, teamKey)
            return { ...m, decryptedContent: plaintext || "[Decryption Failed]" }
          }
          return m
        })
      )

      if (active) {
        setMessages(workspace.id, updatedMsgs)
      }
    }

    decryptHistory()
    return () => { active = false }
  }, [teamKey, messages, workspace.id, setMessages])


  const handleSend = async (e: React.FormEvent, overrideReplyId?: string) => {
    e.preventDefault()
    
    const text = inputText.trim()
    if (!text) return

    const tempId = `temp-${Date.now()}`
    const replyTarget = overrideReplyId || replyingTo?.id || null
    
    // 1. Optimistic Update
    const me = members.find(m => m.users.id === currentUserId)
    const optimisticMsg = {
      id: tempId,
      content: text,
      workspace_id: workspace.id,
      sender_id: currentUserId,
      reply_to_id: replyTarget,
      created_at: new Date().toISOString(),
      is_encrypted: true,
      sender: {
        id: currentUserId,
        full_name: me?.users?.full_name || 'You',
        avatar_url: me?.users?.avatar_url || null,
      }
    }
    
    appendMessage(workspace.id, optimisticMsg as any)
    setInputText('')
    if (!overrideReplyId) setReplyingTo(null)
    sendTypingIndicator('')

    try {
      // 2. Encryption
      let ciphertext: string
      try {
        if (!encryptionSalt) throw new Error('Encryption salt not loaded')
        ciphertext = await encryptForWorkspace(text, workspace.id, encryptionSalt)
      } catch (encErr: any) {
        throw new Error(`Encryption failed: ${encErr.message || 'Check Server Configuration'}`)
      }

      // 3. Server Action
      const result = await sendMessageAction(workspace.id, ciphertext, {
        reply_to_id: replyTarget
      })
      
      if (!result.success || !result.message) {
        throw new Error(result.error || 'The server rejected your message.')
      }

      // 4. Replace temp message with real message ID to prevent duplicates
      const currentMsgs = useTeamStore.getState().messages[workspace.id] || []
      const alreadyExists = currentMsgs.some(m => m.id === result.message!.id)
      
      if (alreadyExists) {
        setMessages(workspace.id, currentMsgs.filter(m => m.id !== tempId))
      } else {
        setMessages(
          workspace.id,
          currentMsgs.map(m => m.id === tempId ? { ...m, id: result.message!.id, created_at: result.message!.created_at } : m)
        )
      }

      // 5. Broadcast for instant delivery (Real-time Fallback)
      // This bypasses postgres_changes latency for a "WhatsApp-like" feel
      broadcastMessage(result.message);

    } catch (err: any) {
      console.error('[Chat] Failed to send:', err)
      alert(`Chat Error: ${err.message}`)
      // Remove optimistic message on error so user knows it failed
      const currentMsgs = useTeamStore.getState().messages[workspace.id] || []
      setMessages(workspace.id, currentMsgs.filter(m => m.id !== tempId))
      setInputText(text) // Restore text for retry
    }
  }

  const isMember = members.some(m => m.users.id === currentUserId)
  const myRole = members.find(m => m.users.id === currentUserId)?.role || 'member'

  const currentMessages = messages[workspace.id] || []
  
  const parentMessages = currentMessages.filter(m => !m.reply_to_id)
  const repliesByParent = currentMessages.filter(m => m.reply_to_id).reduce((acc: any, m: any) => {
    const pid = m.reply_to_id
    if (!acc[pid]) acc[pid] = []
    acc[pid].push(m)
    return acc
  }, {})

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [currentMessages])

  // Group messages by date
  const groupedMessages = parentMessages.reduce((groups: any, message) => {
    const date = formatChatHeader(message.created_at)
    if (!groups[date]) groups[date] = []
    groups[date].push(message)
    return groups
  }, {})

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] border-l border-white/5" onClick={() => setActiveMessageOptions(null)}>
      {/* Chat Header */}
      <div className="h-16 flex items-center justify-between px-4 sm:px-6 border-b border-white/5 bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
            <Lock className="w-4 h-4 text-white/40" />
          </div>
          <div>
            <h3 className="text-sm font-lexend font-bold text-white tracking-tight">End-to-End Encrypted</h3>
            <p className="text-[10px] font-mona text-white/40 uppercase tracking-widest">AES-256-GCM Secure Channel</p>
          </div>
        </div>
        {!isBlocked && (
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setPollModalOpen(true)}
              className="p-2 rounded-lg hover:bg-white/5 text-white/40 hover:text-white transition-colors"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setEventModalOpen(true)}
              className="p-2 rounded-lg hover:bg-white/5 text-white/40 hover:text-white transition-colors"
            >
              <CalendarPlus className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setCodeReviewModalOpen(true)}
              className="p-2 rounded-lg hover:bg-white/5 text-white/40 hover:text-white transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><line x1="6" y1="9" x2="6" y2="21"/></svg>
            </button>
          </div>
        )}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4 sm:space-y-6">
        
        {!isMember && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-400 flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4" />
            <span>You are not a member of this workspace. Switching to the correct account may be required to send messages.</span>
          </div>
        )}

        {isMessagesLoading && (!messages[workspace.id] || messages[workspace.id].length === 0) && (
          <div className="flex justify-center py-10">
            <span className="w-6 h-6 border-4 border-white/20 border-t-white/80 rounded-full animate-spin" />
          </div>
        )}

        {Object.entries(groupedMessages).map(([date, msgs]: [string, any]) => (
          <div key={date} className="space-y-6">
            <div className="flex items-center gap-4 py-2">
              <div className="h-[1px] flex-1 bg-white/5" />
              <span className="text-[10px] font-lexend font-bold text-white/20 uppercase tracking-widest">{date}</span>
              <div className="h-[1px] flex-1 bg-white/5" />
            </div>

            {msgs.map((msg: any) => (
              <div key={msg.id} className={cn(
                "flex gap-4 w-full group animate-in fade-in slide-in-from-bottom-2 duration-300",
                msg.sender_id === currentUserId ? "flex-row-reverse" : "flex-row"
              )}>
                <div className="flex-shrink-0 pt-1">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/5 overflow-hidden ring-1 ring-white/10 group-hover:ring-white/20 transition-all">
                    {msg.sender?.avatar_url ? (
                      <img src={msg.sender.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-lexend font-bold text-white/40">
                        {msg.sender?.full_name?.charAt(0) || '?'}
                      </div>
                    )}
                  </div>
                </div>

                <div className={cn(
                  "flex flex-col gap-1 max-w-[85%] sm:max-w-[75%]",
                  msg.sender_id === currentUserId ? "items-end" : "items-start"
                )}>
                  <div className="flex items-center gap-2 px-1">
                    <span className="text-[11px] font-lexend font-bold text-white/60 tracking-tight">
                      {msg.sender_id === currentUserId ? 'You' : msg.sender?.full_name}
                    </span>
                    <span className="text-[9px] font-mona text-white/20">
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <button onClick={() => setReplyingTo(msg)} className="text-white/20 hover:text-brand-purple transition-colors ml-2" title="Reply">
                      <Reply className="w-3 h-3" />
                    </button>
                    <div className="relative ml-1">
                      <button onClick={(e) => { e.stopPropagation(); setActiveMessageOptions(activeMessageOptions === msg.id ? null : msg.id); }} className="text-white/20 hover:text-brand-purple transition-colors p-1" title="More Options">
                        <MoreHorizontal className="w-3 h-3" />
                      </button>
                      
                      {activeMessageOptions === msg.id && (
                        <div className="absolute right-0 top-full mt-1 w-32 bg-[#1a1b23] border border-white/10 rounded-lg shadow-xl z-50 overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                          <button 
                            className="flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:bg-white/5 hover:text-white w-full text-left transition-colors"
                            onClick={() => {
                              const content = msg.decryptedContent || msg.content;
                              if (content && !content.includes('"type":"code_review_request"')) {
                                navigator.clipboard.writeText(content);
                                toast.success('Copied!');
                              }
                              setActiveMessageOptions(null);
                            }}
                          >
                            <Copy className="w-3.5 h-3.5" /> Copy
                          </button>
                          <button 
                            className="flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:bg-white/5 hover:text-white w-full text-left transition-colors"
                            onClick={() => {
                              setReplyingTo(msg);
                              setActiveMessageOptions(null);
                            }}
                          >
                            <Reply className="w-3.5 h-3.5" /> Reply
                          </button>
                          {msg.sender_id === currentUserId && (
                            <>
                              <button 
                                className="flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:bg-white/5 hover:text-white w-full text-left transition-colors"
                                onClick={() => {
                                  toast.info('Edit coming soon');
                                  setActiveMessageOptions(null);
                                }}
                              >
                                <Edit2 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button 
                                className="flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300 w-full text-left transition-colors"
                                onClick={() => {
                                  toast.info('Delete coming soon');
                                  setActiveMessageOptions(null);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div 
                    className={cn(
                      "px-4 py-2 sm:py-2.5 rounded-2xl text-[15px] font-open-sans leading-relaxed transition-all shadow-lg w-fit whitespace-pre-wrap break-words max-w-full cursor-auto",
                      msg.sender_id === currentUserId 
                        ? "bg-[#625DF5] text-white rounded-tr-none hover:bg-[#625DF5]/90 shadow-[#625DF5]/10" 
                        : "bg-white/5 text-white/90 rounded-tl-none border border-white/5 hover:bg-white/[0.08] shadow-black/20"
                    )}
                    onPointerDown={() => handlePointerDown(msg.id)}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    onContextMenu={(e) => { e.preventDefault(); setActiveMessageOptions(msg.id); }}
                  >
                    {msg.decryptedContent?.includes('"type":"code_review_request"') || msg.content?.includes('"type":"code_review_request"') 
                      ? 'Requested a code review ↓'
                      : (msg.decryptedContent || msg.content)
                    }
                  </div>

                  {/* Render the actual Code Review Card cleanly outside the standard bubble boundary */}
                  {(msg.decryptedContent?.includes('"type":"code_review_request"') || msg.content?.includes('"type":"code_review_request"')) && (
                    <div className="mt-2 w-full">
                      <CodeReviewRequestCard 
                        message={msg} 
                        currentUserId={currentUserId} 
                        members={members} 
                        workspaceId={workspace.id} 
                      />
                    </div>
                  )}

                  {repliesByParent[msg.id] && repliesByParent[msg.id].length > 0 && (
                    <button 
                      onClick={() => setActiveThreadId(msg.id)} 
                      className={cn("mt-1 text-[11px] font-bold text-brand-purple hover:underline flex items-center gap-1 bg-white/5 px-3 py-1 rounded-full w-fit", msg.sender_id === currentUserId && "self-end")}
                    >
                      {repliesByParent[msg.id].length} {repliesByParent[msg.id].length === 1 ? 'reply' : 'replies'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area — hidden and replaced with lock overlay when workspace is blocked */}
      {isBlocked ? (
        <div className="p-4 sm:p-6 bg-white/[0.02] border-t border-white/5 flex items-center justify-center gap-3">
          <Lock className="w-4 h-4 text-red-400/60 shrink-0" />
          <p className="text-[12px] font-mona text-white/30 text-center">
            Messaging is locked — workspace subscription has expired.
          </p>
        </div>
      ) : (
      <div className="p-4 sm:p-6 bg-white/[0.02] border-t border-white/5 flex flex-col">
        {replyingTo && (
          <div className="flex items-center justify-between bg-white/5 border-l-2 border-brand-purple px-4 py-2 rounded-t-xl mb-1 text-xs">
            <div className="flex flex-col max-w-[80%]">
              <span className="font-bold text-brand-purple">Replying to {replyingTo.sender?.full_name || 'Someone'}</span>
              <span className="text-white/60 truncate">{replyingTo.decryptedContent || replyingTo.content}</span>
            </div>
            <button onClick={() => setReplyingTo(null)} className="text-white/40 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <form onSubmit={handleSend} className="relative group">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Secure message..."
            className={cn("w-full h-12 bg-white/5 border border-white/5 pl-12 pr-12 text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#625DF5]/50 focus:border-[#625DF5]/50 transition-all group-hover:bg-white/[0.08]", replyingTo ? "rounded-b-xl" : "rounded-xl")}
          />
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20">
            <ImageIcon className="w-4 h-4" />
          </div>
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#625DF5] flex items-center justify-center text-white disabled:opacity-50 disabled:bg-white/5 transition-all hover:scale-105 active:scale-95 shadow-lg shadow-[#625DF5]/20"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
        <p className="mt-3 text-center text-[10px] font-mona text-white/10 uppercase tracking-widest flex items-center justify-center gap-2">
          <CheckCircle2 className="w-3 h-3 text-[#625DF5]" />
          Messages are encrypted locally before transmission
        </p>
      </div>
      )}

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
      <CreateCodeReviewModal
        isOpen={isCodeReviewModalOpen}
        onClose={() => setCodeReviewModalOpen(false)}
        workspaceId={workspace.id}
        currentUserId={currentUserId}
        members={members}
      />

      {/* Replies Bottom Sheet Overlay */}
      {activeThreadId && (() => {
        const parentMsg = parentMessages.find((m: any) => m.id === activeThreadId)
        if (!parentMsg) return null
        return (
          <div className="absolute inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setActiveThreadId(null)}>
            <div 
              className="w-full h-[85vh] bg-[#1a1b23] border-t border-white/10 rounded-t-[32px] shadow-2xl flex flex-col animate-in slide-in-from-bottom-full duration-300"
              onClick={e => e.stopPropagation()}
            >
              {/* Handle */}
              <div className="w-full flex justify-center pt-3 pb-1 shrink-0">
                <div className="w-12 h-1.5 rounded-full bg-white/20" />
              </div>

              {/* Header */}
              <div className="flex items-center justify-between px-6 pb-4 border-b border-white/10 shrink-0">
                <button onClick={() => setActiveThreadId(null)} className="p-2 -ml-2 text-white/40 hover:text-white transition-colors">
                  <X className="w-6 h-6" />
                </button>
                <h3 className="text-base font-bold text-white">Replies</h3>
                <div className="w-10" />
              </div>

              {/* Thread Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
                {/* Parent Message Preview */}
                <div className="flex gap-4 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-white/5 overflow-hidden flex-shrink-0">
                    {parentMsg.sender?.avatar_url ? (
                      <img src={parentMsg.sender.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white/40">
                        {parentMsg.sender?.full_name?.charAt(0) || '?'}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 w-fit max-w-[85%]">
                    <div className="flex items-center gap-2 px-1">
                      <span className="text-[13px] font-lexend font-bold text-brand-purple tracking-tight">
                        {parentMsg.sender_id === currentUserId ? 'You' : parentMsg.sender?.full_name}
                      </span>
                      <span className="text-[10px] font-mona text-white/20">
                        {new Date(parentMsg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 rounded-2xl rounded-tl-none bg-white/5 border border-white/5 text-[15px] text-white/90 whitespace-pre-wrap break-words max-w-full">
                      {parentMsg.decryptedContent || parentMsg.content}
                    </div>
                  </div>
                </div>
                
                {repliesByParent[activeThreadId]?.map((reply: any) => (
                  <div key={reply.id} className="flex gap-4 group">
                    <div className="w-10 h-10 rounded-xl bg-white/5 overflow-hidden flex-shrink-0">
                      {reply.sender?.avatar_url ? (
                        <img src={reply.sender.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white/40">
                          {reply.sender?.full_name?.charAt(0) || '?'}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 w-fit max-w-[85%]">
                      <div className="flex items-center gap-2 px-1">
                        <span className="text-[13px] font-lexend font-bold text-white/60 tracking-tight">
                          {reply.sender_id === currentUserId ? 'You' : reply.sender?.full_name}
                        </span>
                        <span className="text-[10px] font-mona text-white/20">
                          {new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-[15px] text-white/90 whitespace-pre-wrap break-words max-w-full pl-1">
                        {reply.decryptedContent || reply.content}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reply Input */}
              {isBlocked ? (
                <div className="p-4 bg-white/[0.02] border-t border-white/5 shrink-0 flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4 text-red-400/60" />
                  <p className="text-[12px] font-mona text-white/30 text-center">Messaging is locked</p>
                </div>
              ) : (
              <div className="p-4 bg-white/[0.02] border-t border-white/5 shrink-0">
                <form onSubmit={(e) => handleSend(e, activeThreadId)} className="relative group flex items-center gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Add a reply..."
                    className="w-full h-12 bg-white/5 border border-white/5 rounded-full pl-5 pr-12 text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-brand-purple/50 focus:border-brand-purple/50 transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-brand-purple flex items-center justify-center text-white disabled:opacity-50 disabled:bg-white/5 transition-all shadow-lg"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
              )}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
