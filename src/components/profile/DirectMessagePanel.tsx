'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Send, Loader2, Trash2, Smile, ChevronDown,
  Lock, Zap, Clock, CheckCircle2,
} from 'lucide-react'
import { toast } from 'sonner'
import Image from 'next/image'
import { cn } from '@/lib/utils/cn'
import { useRazorpay } from '@/hooks/useRazorpay'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import type { DirectMessage } from '@/types/message.types'
import { Manrope } from 'next/font/google'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'

const manrope = Manrope({ subsets: ['latin'] })

// ─── Emoji set (text-only) ────────────────────────────────────────────────────

const EMOJI_LIST = [
  '👋','😊','🙏','🔥','💡','🚀','✅','👍','💪','🎯',
  '⚡','🙌','✨','💻','🛠️','🤝','😄','👏','🎉','💯',
  '❤️','😅','🤔','👀','📌','📝','🌟','💬','🔗','⭐',
]

// ─── Types ────────────────────────────────────────────────────────────────────

interface ReceiverUser {
  id: string
  full_name: string
  avatar_url?: string | null
}

interface DirectMessagePanelProps {
  isOpen: boolean
  onClose: () => void
  receiver: ReceiverUser
  currentUserId: string
  canInitiateDM: boolean
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  const d = new Date(iso)
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

// ─── Upgrade CTA ──────────────────────────────────────────────────────────────

function UpgradeCTA({ onClose }: { onClose: () => void }) {
  const [isUpgradingAuto, setIsUpgradingAuto] = useState(false)
  const [isUpgradingManual, setIsUpgradingManual] = useState(false)
  const { displayRazorpay } = useRazorpay()
  const { refetchProfile } = useAuth()
  const router = useRouter()
  const isUpgrading = isUpgradingAuto || isUpgradingManual

  const handleUpgradeAuto = async () => {
    try {
      setIsUpgradingAuto(true)
      const res = await fetch('/api/payments/developer-pro/subscribe', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to initialize payment')
      displayRazorpay({
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'Developer Pro Subscription (Auto-Renew)',
        handler: async () => {
          toast.success('Payment successful! Upgrading your account...')
          setTimeout(() => {
            refetchProfile()
            toast.success('Welcome to Developer Pro! You can now message directly.')
            router.refresh()
            onClose()
          }, 2000)
        },
        prefill: { name: data.user_name, email: data.user_email },
        theme: { color: '#8B5CF6' },
      })
    } catch (error: any) {
      toast.error(error.message || 'Something went wrong')
    } finally {
      setIsUpgradingAuto(false)
    }
  }

  const handleUpgradeManual = async () => {
    try {
      setIsUpgradingManual(true)
      const res = await fetch('/api/payments/developer-pro/manual-checkout', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to initialize payment')
      displayRazorpay({
        // @ts-expect-error order_id is required for manual checkout
        order_id: data.order_id,
        name: 'DEVOCEAN',
        description: 'Developer Pro (1-Month Pass)',
        handler: async (response: any) => {
          toast.success('Payment successful! Verifying...')
          try {
            const vRes = await fetch('/api/payments/developer-pro/manual-verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
              }),
            })
            if (!vRes.ok) {
              const vd = await vRes.json()
              throw new Error(vd.message || 'Verification failed')
            }
            refetchProfile()
            toast.success('Welcome to Developer Pro!')
            router.refresh()
            onClose()
          } catch (ve: any) {
            toast.error(ve.message || 'Verification failed. Contact support.')
          }
        },
        prefill: { name: data.user_name, email: data.user_email },
        theme: { color: '#8B5CF6' },
      })
    } catch (error: any) {
      toast.error(error.message || 'Something went wrong')
    } finally {
      setIsUpgradingManual(false)
    }
  }

  const benefits = [
    'Direct message any developer',
    'Priority in search results',
    'Verified badge on profile',
    'Unlimited project uploads',
    'GitHub sync & star showcase',
  ]

  return (
    <div className="border-t border-white/5 bg-[#0d0d10] px-4 py-4 space-y-3 shrink-0">
      <div className="flex items-center gap-2">
        <div className="flex items-center justify-center w-7 h-7 rounded-full bg-amber-500/10 border border-amber-500/20">
          <Lock className="w-3.5 h-3.5 text-amber-400" />
        </div>
        <div>
          <p className="text-[12px] font-bold text-white/90">Upgrade to send messages</p>
          <p className="text-[10px] text-white/40">You can read history — messaging needs Pro</p>
        </div>
      </div>

      <div className="space-y-1">
        {benefits.map((b) => (
          <div key={b} className="flex items-center gap-2">
            <CheckCircle2 className="w-3 h-3 text-brand-purple shrink-0" />
            <span className="text-[11px] text-white/55">{b}</span>
          </div>
        ))}
      </div>

      <p className="text-center">
        <span className="text-brand-purple font-bold text-[15px]">₹99</span>
        <span className="text-white/30 text-[11px]"> / month</span>
      </p>

      {/* Shiny orange-yellow auto-renew button */}
      <button
        onClick={handleUpgradeAuto}
        disabled={isUpgrading}
        className="relative w-full h-10 rounded-xl font-bold text-[13px] flex items-center justify-center gap-2 overflow-hidden text-black transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-400 shadow-[0_0_20px_rgba(251,191,36,0.25)] hover:shadow-[0_0_30px_rgba(251,191,36,0.45)] hover:scale-[1.02]"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-full animate-shimmer pointer-events-none" />
        {isUpgradingAuto ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            <Zap className="w-4 h-4 fill-black" />
            Upgrade — ₹99/month (Auto-Renew)
          </>
        )}
      </button>

      <button
        onClick={handleUpgradeManual}
        disabled={isUpgrading}
        className="w-full h-9 rounded-xl font-semibold text-[12px] flex items-center justify-center gap-2 bg-white/5 border border-white/10 text-white/55 hover:text-white hover:bg-white/10 transition-all active:scale-[0.98] disabled:opacity-60"
      >
        {isUpgradingManual ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            <Clock className="w-3.5 h-3.5" />
            Pay Once Manually (1 Month)
          </>
        )}
      </button>
    </div>
  )
}

// ─── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({
  msg,
  isMine,
  onDelete,
}: {
  msg: DirectMessage
  isMine: boolean
  onDelete: (id: string) => void
}) {
  const [hovered, setHovered] = useState(false)

  if (msg.is_deleted) {
    return (
      <div className={cn('flex', isMine ? 'justify-end' : 'justify-start')}>
        <span className="text-[11px] text-white/25 italic px-1">
          {isMine ? 'You deleted this message' : 'Message was deleted'}
        </span>
      </div>
    )
  }

  return (
    <div
      className={cn('flex items-end gap-1.5 group', isMine ? 'justify-end' : 'justify-start')}
      onMouseEnter={() => isMine && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {isMine && (
        <AnimatePresence>
          {hovered && (
            <motion.button
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.12 }}
              onClick={() => onDelete(msg.id)}
              className="p-1 rounded-full bg-white/5 hover:bg-red-500/20 text-white/25 hover:text-red-400 transition-all shrink-0 mb-5"
              title="Delete message"
            >
              <Trash2 className="w-3 h-3" />
            </motion.button>
          )}
        </AnimatePresence>
      )}

      <div className="max-w-[76%] space-y-0.5">
        <div
          className={cn(
            'px-3 py-2 rounded-2xl text-[13px] leading-relaxed break-words',
            manrope.className,
            isMine
              ? 'bg-[#0070f3] text-white rounded-br-sm'
              : 'bg-white/8 text-white/90 border border-white/5 rounded-bl-sm',
          )}
        >
          {msg.message}
        </div>
        <p className={cn('text-[10px] text-white/20 px-1', isMine ? 'text-right' : 'text-left')}>
          {formatTime(msg.created_at)}
        </p>
      </div>
    </div>
  )
}

// ─── Main Panel ────────────────────────────────────────────────────────────────

export function DirectMessagePanel({
  isOpen,
  onClose,
  receiver,
  currentUserId,
  canInitiateDM,
}: DirectMessagePanelProps) {
  const [messages, setMessages] = useState<DirectMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [isFetchingMore, setIsFetchingMore] = useState(false)
  const [text, setText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [showEmojis, setShowEmojis] = useState(false)
  const [mounted, setMounted] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const MAX = 1000

  const supabase = createClient()

  useEffect(() => {
    setMounted(true)
  }, [])

  const fetchHistory = useCallback(async (cursor?: string) => {
    if (!receiver.id) return
    cursor ? setIsFetchingMore(true) : setIsLoading(true)
    try {
      const url = `/api/messages/direct?with=${receiver.id}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
      const res = await fetch(url)
      if (!res.ok) throw new Error('Failed to load messages')
      const data = await res.json()
      setMessages(prev => cursor ? [...data.messages, ...prev] : data.messages)
      setHasMore(data.hasMore)
    } catch {
      toast.error('Could not load message history')
    } finally {
      cursor ? setIsFetchingMore(false) : setIsLoading(false)
    }
  }, [receiver.id])

  useEffect(() => {
    if (isOpen) {
      fetchHistory()
    } else {
      setMessages([])
      setHasMore(false)
      setText('')
      setShowEmojis(false)
    }
  }, [isOpen, fetchHistory])

  useEffect(() => {
    if (!isFetchingMore) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isFetchingMore])

  const loadMore = () => {
    if (!hasMore || isFetchingMore || messages.length === 0) return
    fetchHistory(messages[0].created_at)
  }

  // Real-time listener
  useEffect(() => {
    if (!isOpen || !receiver.id) return

    const channel = supabase
      .channel(`direct_messages_${currentUserId}_${receiver.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'direct_messages' },
        (payload) => {
          const newMsg = payload.new as DirectMessage
          
          if (payload.eventType === 'INSERT') {
            if (
              (newMsg.sender_id === currentUserId && newMsg.receiver_id === receiver.id) ||
              (newMsg.sender_id === receiver.id && newMsg.receiver_id === currentUserId)
            ) {
              setMessages((prev) => {
                if (prev.find((m) => m.id === newMsg.id)) return prev // Avoid duplicates from optimistic UI
                return [...prev, newMsg]
              })
            }
          }

          if (payload.eventType === 'UPDATE') {
            setMessages((prev) => prev.map((m) => (m.id === newMsg.id ? { ...m, ...newMsg } : m)))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [isOpen, receiver.id, currentUserId, supabase])

  const handleSend = async () => {
    const trimmed = text.trim()
    if (!trimmed || isSending) return
    if (trimmed.length > MAX) {
      toast.error(`Message too long (max ${MAX} chars)`)
      return
    }
    setIsSending(true)

    const optimistic: DirectMessage = {
      id: `opt-${Date.now()}`,
      sender_id: currentUserId,
      receiver_id: receiver.id,
      message: trimmed,
      is_deleted: false,
      created_at: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimistic])
    setText('')
    setShowEmojis(false)

    try {
      const res = await fetch('/api/messages/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiver_id: receiver.id, message: trimmed }),
      })
      if (!res.ok) {
        if (res.status === 403) {
          const d = await res.json()
          toast.error(d.message || 'Pro required')
        } else {
          toast.error('Failed to send message')
        }
        setMessages(prev => prev.filter(m => m.id !== optimistic.id))
        return
      }

      const resData = await res.json()
      
      // Update optimistic message with real ID and timestamp from backend
      setMessages(prev => prev.map(m => m.id === optimistic.id ? { 
        ...m, 
        id: resData.message_id, 
        created_at: resData.created_at || m.created_at 
      } : m))

    } catch (err: any) {
      setMessages(prev => prev.filter(m => m.id !== optimistic.id))
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleDelete = async (id: string) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, is_deleted: true } : m))
    try {
      const res = await fetch(`/api/messages/direct?id=${id}`, { method: 'DELETE' })
      if (!res.ok) {
        setMessages(prev => prev.map(m => m.id === id ? { ...m, is_deleted: false } : m))
        toast.error('Failed to delete message')
      }
    } catch {
      setMessages(prev => prev.map(m => m.id === id ? { ...m, is_deleted: false } : m))
      toast.error('Failed to delete message')
    }
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="dmp-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[190] bg-black/40 backdrop-blur-sm"
          />

          {/* Modal / Bottom Sheet Panel */}
          <div className="fixed inset-0 z-[200] flex flex-col justify-end sm:justify-center sm:items-center pointer-events-none">
            <motion.div
              key="dmp-panel"
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="relative flex flex-col bg-[#0a0a0d] border border-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.5)] font-['Manrope'] pointer-events-auto
                         w-full h-[100dvh] rounded-t-2xl sm:rounded-2xl sm:w-[600px] sm:h-[80vh] sm:max-h-[800px]"
            >
            {/* Ambient glows */}
            <div className="pointer-events-none absolute top-20 -left-10 w-40 h-40 rounded-full bg-[#0070f3]/5 blur-[60px]" />
            <div className="pointer-events-none absolute bottom-32 -left-10 w-32 h-32 rounded-full bg-brand-purple/5 blur-[60px]" />

            {/* Header */}
            <div className="relative z-10 flex items-center gap-3 px-4 py-4 border-b border-white/5 bg-white/[0.02] shrink-0 sm:rounded-t-2xl rounded-t-3xl">
              <div className="relative w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/10 bg-white/5">
                {receiver.avatar_url ? (
                  <Image src={receiver.avatar_url} alt={receiver.full_name} fill className="object-cover" unoptimized />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/40 text-sm font-bold">
                    {receiver.full_name[0]?.toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold text-white truncate">{receiver.full_name}</p>
                <p className="text-[10px] text-white/30">Direct Message</p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-white/30 hover:text-white hover:bg-white/8 transition-all shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* History area */}
            <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 space-y-3 overscroll-contain">
              {hasMore && (
                <div className="flex justify-center">
                  <button
                    onClick={loadMore}
                    disabled={isFetchingMore}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] text-white/40 hover:text-white/70 transition-all"
                  >
                    {isFetchingMore ? <Loader2 className="w-3 h-3 animate-spin" /> : <ChevronDown className="w-3 h-3 rotate-180" />}
                    Load older messages
                  </button>
                </div>
              )}

              {isLoading && (
                <div className="flex flex-col gap-3 animate-pulse">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={cn('h-8 rounded-2xl bg-white/5', i % 2 === 0 ? 'self-start w-48' : 'self-end w-36')}
                    />
                  ))}
                </div>
              )}

              {!isLoading && messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-16">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                    <Send className="w-5 h-5 text-white/20 -rotate-45 -mt-1" />
                  </div>
                  <div>
                    <p className="text-[13px] text-white/40 font-medium">No messages yet</p>
                    <p className="text-[11px] text-white/20 mt-0.5">
                      {canInitiateDM
                        ? `Send the first message to ${receiver.full_name}`
                        : 'Messages you exchange will appear here'}
                    </p>
                  </div>
                </div>
              )}

              {!isLoading && messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  msg={msg}
                  isMine={msg.sender_id === currentUserId}
                  onDelete={handleDelete}
                />
              ))}

              <div ref={bottomRef} />
            </div>

            {/* Bottom: input or upgrade CTA */}
            {canInitiateDM ? (
              <div className="relative z-10 border-t border-white/5 bg-[#0d0d10] px-3 py-3 space-y-2 shrink-0">
                <AnimatePresence>
                  {showEmojis && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="grid grid-cols-10 gap-0.5 p-2 rounded-xl bg-white/5 border border-white/5"
                    >
                      {EMOJI_LIST.map((e) => (
                        <button
                          key={e}
                          onClick={() => setText(prev => prev + e)}
                          className="text-lg hover:scale-125 transition-transform flex items-center justify-center h-7 rounded-lg hover:bg-white/10"
                        >
                          {e}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Input row perfectly horizontally aligned */}
                <div className="flex items-center gap-2 relative h-10 w-full bg-white/5 border border-white/10 rounded-2xl overflow-hidden focus-within:border-white/20 focus-within:bg-white/8 transition-colors shrink-0">
                  <button
                    onClick={() => setShowEmojis(!showEmojis)}
                    className="h-full pl-3 pr-2 flex items-center justify-center text-white/30 hover:text-white transition-colors"
                  >
                    <Smile className="w-5 h-5" />
                  </button>

                  <div className="flex-1 relative">
                    <input
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Message..."
                      maxLength={MAX}
                      className="w-full bg-transparent text-[13px] text-white outline-none placeholder:text-white/25 overflow-hidden min-w-0"
                    />
                  </div>

                  <button
                    onClick={handleSend}
                    disabled={isSending || !text.trim()}
                    className="h-full pr-3 pl-2 flex items-center justify-center text-[#0070f3] disabled:text-white/20 hover:scale-110 active:scale-95 transition-all"
                  >
                    {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative z-10">
                <UpgradeCTA onClose={onClose} />
              </div>
            )}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}
