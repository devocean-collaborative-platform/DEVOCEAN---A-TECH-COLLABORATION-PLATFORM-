'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Plus, Trash2, BarChart3, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { encryptMessage } from '@/lib/encryption/crypto'
import { useTeamStore } from '@/store/useTeamStore'
import type { DecryptedMessage } from '@/types/message.types'
import type { Poll, PollOption } from '@/types/polls_events.types'

interface CreatePollModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  teamKey: CryptoKey | null
  currentUserId: string
}

export function CreatePollModal({ isOpen, onClose, workspaceId, teamKey, currentUserId }: CreatePollModalProps) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleAddOption = () => {
    if (options.length < 10) {
      setOptions([...options, ''])
    }
  }

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index))
    }
  }

  const handleUpdateOption = (index: number, value: string) => {
    const newOptions = [...options]
    newOptions[index] = value
    setOptions(newOptions)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!teamKey) {
      toast.error('Encryption key missing. Cannot create secure poll.')
      return
    }

    const filteredOptions = options.filter(opt => opt.trim() !== '')
    if (filteredOptions.length < 2) {
      toast.error('At least 2 options are required.')
      return
    }

    setIsSubmitting(true)
    
    try {
      const messageId = crypto.randomUUID()
      const pollId = crypto.randomUUID()
      const store = useTeamStore.getState()

      // Optimistic Update
      const newPoll: Poll = {
        id: pollId,
        message_id: messageId,
        workspace_id: workspaceId,
        question: question,
        allow_multiple: false,
        expires_at: null,
        created_by: currentUserId,
        created_at: new Date().toISOString()
      }
      store.addPoll(workspaceId, newPoll)

      const newOptions: PollOption[] = filteredOptions.map(opt => ({
        id: crypto.randomUUID(),
        poll_id: pollId,
        option_text: opt,
        created_at: null,
      }))
      store.setPollOptions(pollId, newOptions)

      const newMessage: DecryptedMessage = {
        id: messageId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: '',
        message_type: 'poll',
        decryptedContent: `Launched a team poll: ${question}`,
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
      toast.success('Poll creating...')
      onClose()
      setQuestion('')
      setOptions(['', ''])

      // Background Processing
      // Encrypt everything
      const encryptedQuestion = await encryptMessage(question, teamKey)
      const encryptedOptions = await Promise.all(
        filteredOptions.map(opt => encryptMessage(opt, teamKey))
      )

      fetch('/api/messages/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: messageId,
          workspace_id: workspaceId,
          question: encryptedQuestion,
          options: encryptedOptions,
          allow_multiple: false
        })
      }).then(async res => {
        if (!res.ok) {
          const errorData = await res.json()
          throw new Error(errorData.message || errorData.error || 'API Error')
        }
        toast.success('Poll created successfully!')
      }).catch(err => {
        console.error(err)
        toast.error('Failed to finalize poll creation.')
        // Rollback optimistic update
        const currentMsgs = store.messages[workspaceId] || [];
        store.setMessages(workspaceId, currentMsgs.filter(m => m.id !== messageId));
      })

    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Failed to create poll.')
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
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-lexend font-bold text-[20px] text-white">Create Workspace Poll</h3>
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

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Question */}
              <div className="space-y-2">
                <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">The Question</label>
                <textarea
                  required
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="What should the team decide on?"
                  className="w-full h-24 bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-white font-mona text-[15px] focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 transition-all outline-none resize-none placeholder-white/10"
                />
              </div>

              {/* Options */}
              <div className="space-y-3">
                <label className="font-jetbrains text-[11px] text-white/30 uppercase tracking-widest pl-1">Options</label>
                <div className="space-y-2">
                  {options.map((option, index) => (
                    <div key={index} className="flex gap-2 group">
                      <input
                        required
                        value={option}
                        onChange={(e) => handleUpdateOption(index, e.target.value)}
                        placeholder={`Option ${index + 1}`}
                        className="flex-1 bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 h-12 text-white font-mona text-[14px] focus:border-white/20 transition-all outline-none placeholder-white/5"
                      />
                      {options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(index)}
                          className="w-12 h-12 flex items-center justify-center rounded-xl bg-red-500/5 text-red-500/40 hover:text-red-500 hover:bg-red-500/10 border border-white/[0.04] transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {options.length < 10 && (
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="flex items-center gap-2 text-amber-500/60 hover:text-amber-500 font-lexend text-[13px] px-2 py-1 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Add Option
                  </button>
                )}
              </div>

              {/* Submit */}
              <button
                disabled={isSubmitting || !question.trim()}
                className="w-full h-14 bg-amber-500 hover:bg-amber-400 disabled:bg-amber-500/20 disabled:text-white/20 text-black font-lexend font-bold text-[15px] rounded-2xl shadow-[0_8px_24px_rgba(245,158,11,0.2)] hover:shadow-[0_12px_32px_rgba(245,158,11,0.3)] transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                ) : (
                  <>
                    <BarChart3 className="w-5 h-5" />
                    Launch Team Poll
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

