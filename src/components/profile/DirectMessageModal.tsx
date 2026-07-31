'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Send, Loader2, MessageSquare } from 'lucide-react'
import { toast } from 'sonner'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { cn } from '@/lib/utils/cn'
import Image from 'next/image'

interface ReceiverUser {
  id: string
  full_name: string
  avatar_url?: string
}

interface DirectMessageModalProps {
  isOpen: boolean
  onClose: () => void
  receiver: ReceiverUser
}

export function DirectMessageModal({ isOpen, onClose, receiver }: DirectMessageModalProps) {
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const maxLength = 400

  // ── Scroll Lock Removed ──
  // User explicitly requested "ALOUGHT IT WILL BE SCROLLABLE"

  const handleSend = async () => {
    if (!message.trim()) {
      toast.error('Please enter a message')
      return
    }

    if (message.length > maxLength) {
      toast.error(`Message exceeds ${maxLength} characters`)
      return
    }

    setIsSending(true)
    try {
      const res = await fetch('/api/messages/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiver_id: receiver.id,
          message: message.trim(),
        }),
      })

      if (!res.ok) {
        // ── Moderation gate — not an error, a platform restriction ──
        if (res.status === 403) {
          const data = await res.json()
          toast.warning(data.message || 'Your account is restricted from sending messages.', { duration: 5000 })
          return
        }
        const error = await res.json()
        throw new Error(error.message || 'Failed to send message')
      }

      toast.success('Message sent directly to ' + receiver.full_name)
      setMessage('')
      onClose()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Something went wrong while sending message')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-xl"
          />

          {/* Modal content */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0c]/90 p-1 shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/5 bg-white/5 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 overflow-hidden relative">
                  {receiver.avatar_url ? (
                    <Image src={receiver.avatar_url} alt={receiver.full_name} fill className="object-cover" unoptimized />
                  ) : (
                    <MessageSquare className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Direct Message</h3>
                  <p className="text-sm text-white/50">To: {receiver.full_name}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-full p-2 text-white/40 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="relative">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your message here... I'll see this in my notifications."
                  rows={10}
                  className="w-full resize-none rounded-xl border border-white/5 bg-white/5 p-4 text-white placeholder:text-white/20 focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/50 transition-all"
                  maxLength={maxLength}
                />
                <div className={cn(
                  "absolute bottom-3 right-4 text-xs font-medium transition-colors",
                  message.length > maxLength * 0.9 ? "text-orange-400" : "text-white/20"
                )}>
                  {message.length} / {maxLength}
                </div>
              </div>
              
              {/* Emoji bar */}
              <div className="flex items-center gap-4 mt-4 px-2 overflow-x-auto pb-2 scrollbar-hide">
                {['👋', '🚀', '💻', '💡', '🔥', '🙌', '✨', '🙏'].map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => setMessage(prev => prev + emoji)}
                    className="text-xl hover:scale-125 transition-transform"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={onClose}
                  className="rounded-xl px-6 py-2.5 text-sm font-medium text-white/60 hover:bg-white/5 hover:text-white transition-all"
                >
                  Cancel
                </button>
                <ShinyButton
                  onClick={handleSend}
                  disabled={isSending || !message.trim()}
                  className="min-w-[140px] rounded-xl"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Send Message
                    </>
                  )}
                </ShinyButton>
              </div>
            </div>

            {/* Glowing accents */}
            <div className="absolute -left-20 -top-20 h-40 w-40 rounded-full bg-cyan-500/10 blur-[80px]" />
            <div className="absolute -bottom-20 -right-20 h-40 w-40 rounded-full bg-purple-500/10 blur-[80px]" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

