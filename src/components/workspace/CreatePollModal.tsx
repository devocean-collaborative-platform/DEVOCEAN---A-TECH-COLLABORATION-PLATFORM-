'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Plus, Trash2, Loader2, BarChart3 } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import { encryptForWorkspace } from '@/lib/encryption'

interface CreatePollModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
}

export function CreatePollModal({ isOpen, onClose, workspaceId }: CreatePollModalProps) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [allowMultiple, setAllowMultiple] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleAddOption = () => {
    if (options.length < 10) {
      setOptions([...options, ''])
    }
  }

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      const newOptions = [...options]
      newOptions.splice(index, 1)
      setOptions(newOptions)
    }
  }

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...options]
    newOptions[index] = value
    setOptions(newOptions)
  }

  const handleSubmit = async () => {
    const validOptions = options.filter(opt => opt.trim() !== '')
    if (!question.trim() || validOptions.length < 2) {
      toast.error('Please provide a question and at least 2 options')
      return
    }

    setIsSubmitting(true)
    try {
      // Encrypt the question for the message content
      const encryptedContent = await encryptForWorkspace(question, workspaceId)

      const res = await fetch(`/api/messages/${workspaceId}/poll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          options: validOptions,
          allowMultiple,
          encryptedContent
        })
      })

      if (!res.ok) throw new Error('Failed to create poll')

      toast.success('Poll created successfully!')
      onClose()
      setQuestion('')
      setOptions(['', ''])
    } catch (err) {
      console.error(err)
      toast.error('Failed to create poll')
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
          className="relative z-10 w-full max-w-lg bg-[#111] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        >
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/20 rounded-lg">
                <BarChart3 className="w-5 h-5 text-purple-400" />
              </div>
              <h2 className="text-lg font-bold text-white font-lexend">Create New Poll</h2>
            </div>
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <label className="text-xs font-jetbrains text-purple-400 uppercase tracking-widest">Question</label>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What's on your mind?"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 focus:outline-none focus:border-purple-500/50 transition-all resize-none min-h-[80px]"
              />
            </div>

            <div className="space-y-3">
              <label className="text-xs font-jetbrains text-purple-400 uppercase tracking-widest">Options</label>
              <div className="space-y-2">
                {options.map((option, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      type="text"
                      value={option}
                      onChange={(e) => handleOptionChange(index, e.target.value)}
                      placeholder={`Option ${index + 1}`}
                      className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-purple-500/30 transition-all font-mona"
                    />
                    {options.length > 2 && (
                      <button
                        onClick={() => handleRemoveOption(index)}
                        className="p-2 text-white/20 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {options.length < 10 && (
                <button
                  onClick={handleAddOption}
                  className="flex items-center gap-2 text-xs text-purple-400/60 hover:text-purple-400 transition-colors py-2"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Option</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 p-4 bg-white/[0.03] border border-white/5 rounded-xl">
              <input
                type="checkbox"
                id="allowMultiple"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="w-4 h-4 rounded border-white/10 bg-black/40 text-purple-600 focus:ring-purple-500/50"
              />
              <label htmlFor="allowMultiple" className="text-sm text-white/70 font-mona cursor-pointer select-none">
                Allow multiple choice answers
              </label>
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
              disabled={isSubmitting || !question.trim() || options.filter(o => o.trim()).length < 2}
              className="flex-1"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating...</span>
                </div>
              ) : (
                "Post Poll to Chat"
              )}
            </ShinyButton>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

