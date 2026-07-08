'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Calendar, MapPin, AlignLeft, Clock, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { encryptMessage } from '@/lib/encryption/crypto'
import { useTeamStore } from '@/store/useTeamStore'
import type { DecryptedMessage } from '@/types/message.types'
import type { MeetingEvent } from '@/types/polls_events.types'

interface CreateEventModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  teamKey: CryptoKey | null
  currentUserId: string
}

export function CreateEventModal({ isOpen, onClose, workspaceId, teamKey, currentUserId }: CreateEventModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [location, setLocation] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!teamKey) {
      toast.error('Encryption key missing.')
      return
    }

    setIsSubmitting(true)
    try {
      const messageId = crypto.randomUUID()
      const eventId = crypto.randomUUID()
      const startDateTime = new Date(`${date}T${startTime}`).toISOString()
      const store = useTeamStore.getState()

      // Optimistic Update
      const newEvent: MeetingEvent = {
        id: eventId,
        message_id: messageId,
        workspace_id: workspaceId,
        title: title,
        description: description,
        starts_at: startDateTime,
        ends_at: null,
        location: location || null,
        created_by: currentUserId,
        created_at: new Date().toISOString(),
        reminders_enabled_at: new Date().toISOString(),
        reminder_sent_at: null
      }
      store.addEvent(workspaceId, newEvent)

      const newMessage: DecryptedMessage = {
        id: messageId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: '',
        message_type: 'event',
        decryptedContent: title,
        is_encrypted: true,
        created_at: new Date().toISOString(),
        sender: {
          id: currentUserId,
          full_name: 'You',
          avatar_url: null
        }
      } as any;
      store.appendMessage(workspaceId, newMessage)

      // INSTANT UI RESPONSE
      toast.success('Event scheduling...')
      onClose()
      setTitle('')
      setDescription('')
      setDate('')
      setStartTime('')
      setLocation('')

      // Background Processing
      // Encrypt sensitive fields
      const encryptedTitle = await encryptMessage(title, teamKey)
      const encryptedDesc = description ? await encryptMessage(description, teamKey) : null

      fetch('/api/messages/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: eventId,
          message_id: messageId,
          workspace_id: workspaceId,
          title: encryptedTitle,
          description: encryptedDesc,
          starts_at: startDateTime,
          location: location || null
        })
      }).then(async res => {
        if (!res.ok) {
          const errorData = await res.json()
          throw new Error(errorData.message || errorData.error || 'API Error')
        }
        toast.success('Event scheduled!')
      }).catch(err => {
        console.error(err)
        toast.error('Failed to finalize event scheduling.')
        // Rollback optimistic update
        const currentMsgs = store.messages[workspaceId] || [];
        store.setMessages(workspaceId, currentMsgs.filter(m => m.id !== messageId));
      })

    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Failed to schedule event.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[110] w-full max-w-[500px] bg-[#0A0A0A] border border-white/[0.08] rounded-3xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-white/[0.04] flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-lexend font-bold text-[20px] text-white">Schedule Team Event</h3>
                  <div className="flex items-center gap-1.5 text-white/30 text-[11px] font-mona uppercase tracking-wider">
                    <Lock className="w-3 h-3 text-emerald-500/50" />
                    <span>End-to-End Encrypted</span>
                  </div>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 text-white/30 hover:text-white transition-colors rounded-full hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Title */}
              <div className="space-y-2">
                <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">Event Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Kickoff Meeting, Design Review, etc."
                  className="w-full h-12 bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 text-white font-mona text-[15px] focus:border-indigo-500/50 transition-all outline-none placeholder-white/10"
                />
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">Date</label>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-12 bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 text-white font-mona text-[14px] focus:border-indigo-500/50 transition-all outline-none [color-scheme:dark]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">Start Time</label>
                  <input
                    required
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full h-12 bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 text-white font-mona text-[14px] focus:border-indigo-500/50 transition-all outline-none [color-scheme:dark]"
                  />
                </div>
              </div>

              {/* Location */}
              <div className="space-y-2">
                <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">Location / Link</label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Zoom Link or Physical Address"
                    className="w-full h-12 bg-white/[0.03] border border-white/[0.06] rounded-xl pl-12 pr-4 text-white font-mona text-[14px] focus:border-indigo-500/50 transition-all outline-none placeholder-white/10"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">Description (Optional)</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share details or agenda..."
                  className="w-full h-24 bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-white font-mona text-[14px] focus:border-indigo-500/50 transition-all outline-none resize-none placeholder-white/10"
                />
              </div>

              {/* Submit */}
              <button
                disabled={isSubmitting || !title.trim() || !date || !startTime}
                className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/20 disabled:text-white/20 text-white font-lexend font-bold text-[15px] rounded-2xl shadow-[0_8px_24px_rgba(79,70,229,0.2)] hover:shadow-[0_12px_32px_rgba(79,70,229,0.3)] transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Calendar className="w-5 h-5" />
                    Share Event with Team
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

