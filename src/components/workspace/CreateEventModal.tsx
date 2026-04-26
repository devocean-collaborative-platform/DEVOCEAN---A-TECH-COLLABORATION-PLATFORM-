'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Calendar, MapPin, AlignLeft, Clock, Loader2 } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import { encryptForWorkspace } from '@/lib/encryption'

interface CreateEventModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
}

export function CreateEventModal({ isOpen, onClose, workspaceId }: CreateEventModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [location, setLocation] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!title.trim() || !startTime) {
      toast.error('Please provide a title and start time')
      return
    }

    setIsSubmitting(true)
    try {
      // Encrypt a summary for the message content
      const summary = `Event: ${title} at ${startTime}`
      const encryptedContent = await encryptForWorkspace(summary, workspaceId)

      const res = await fetch(`/api/messages/${workspaceId}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          startTime,
          endTime: endTime || undefined,
          location,
          encryptedContent
        })
      })

      if (!res.ok) throw new Error('Failed to create event')

      toast.success('Meeting event created!')
      onClose()
      // Reset
      setTitle('')
      setDescription('')
      setStartTime('')
      setEndTime('')
      setLocation('')
    } catch (err) {
      console.error(err)
      toast.error('Failed to create event')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />

        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="relative z-10 w-full max-w-lg bg-[#0F0F0F] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        >
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-500/20 rounded-lg">
                <Calendar className="w-5 h-5 text-indigo-400" />
              </div>
              <h2 className="text-lg font-bold text-white font-lexend">Schedule Event</h2>
            </div>
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <label className="text-xs font-jetbrains text-indigo-400 uppercase tracking-widest">Event Title</label>
              <div className="relative">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Sync, Design Review..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-indigo-500/50 transition-all font-mona"
                />
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-jetbrains text-indigo-400 uppercase tracking-widest">Start Time</label>
                <div className="relative">
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-indigo-500/50 transition-all font-mona text-sm [color-scheme:dark]"
                  />
                  <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-jetbrains text-indigo-400 uppercase tracking-widest">End Time (Opt)</label>
                <div className="relative">
                  <input
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-indigo-500/50 transition-all font-mona text-sm [color-scheme:dark]"
                  />
                  <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-jetbrains text-indigo-400 uppercase tracking-widest">Location / Link</label>
              <div className="relative">
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Zoom, Google Meet, Office..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-indigo-500/50 transition-all font-mona"
                />
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-jetbrains text-indigo-400 uppercase tracking-widest">Description</label>
              <div className="relative">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Meeting agenda, details, etc."
                  rows={3}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-indigo-500/50 transition-all font-mona resize-none"
                />
                <AlignLeft className="absolute left-4 top-4 w-4 h-4 text-white/20" />
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-white/5 bg-white/[0.02] flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-white/40 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <ShinyButton
              variant="primary"
              onClick={handleSubmit}
              disabled={isSubmitting || !title.trim() || !startTime}
              className="flex-1"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Scheduling...</span>
                </div>
              ) : (
                "Post Event to Chat"
              )}
            </ShinyButton>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

