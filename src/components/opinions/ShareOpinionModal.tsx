'use client'

import React, { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Share2, Globe, Lock, Users, Send, X, Loader2 } from 'lucide-react'
import { useUser } from '@clerk/nextjs'

interface ShareOpinionModalProps {
  isOpen: boolean
  onClose: () => void
  opinionToShare?: any // If sharing an existing opinion
}

export function ShareOpinionModal({ isOpen, onClose, opinionToShare }: ShareOpinionModalProps) {
  const { user } = useUser()
  const queryClient = useQueryClient()
  
  const [body, setBody] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [visibility, setVisibility] = useState<'public' | 'connections' | 'private'>('public')

  async function handleShare(e: React.FormEvent) {
    e.preventDefault()
    
    if (body.trim().length < 5) {
      toast.error('Please add a few more words to your share.')
      return
    }

    setIsSubmitting(true)
    try {
      // Simulate API call for now or handle actual sharing logic
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      toast.success('Opinion shared to your feed!')
      setBody('')
      onClose()
    } catch (error) {
      toast.error('Failed to share. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Share Opinion" width="md">
      <div className="flex flex-col gap-6">
        
        {/* User Context */}
        <div className="flex items-center gap-3">
          <img 
            src={user?.imageUrl || "https://www.gravatar.com/avatar/?d=mp"} 
            alt="User" 
            className="w-10 h-10 rounded-full border border-white/10"
          />
          <div className="flex flex-col">
            <span className="text-white font-mona font-bold text-sm">{user?.fullName}</span>
            <div className="flex items-center gap-2">
               <button 
                onClick={() => setVisibility('public')}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                  visibility === 'public' ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' : 'bg-white/5 border-white/10 text-white/40'
                }`}
               >
                 <Globe className="w-3 h-3" /> PUBLIC
               </button>
               <button 
                onClick={() => setVisibility('connections')}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                  visibility === 'connections' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-white/5 border-white/10 text-white/40'
                }`}
               >
                 <Users className="w-3 h-3" /> CONNECTIONS
               </button>
            </div>
          </div>
        </div>

        {/* Input Area */}
        <div className="flex flex-col gap-2">
          <textarea 
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add your own thoughts to this opinion..."
            className="w-full bg-[#0b0c0f] border border-white/10 rounded-xl p-4 text-white placeholder-white/20 text-sm font-mona min-h-[120px] focus:outline-none focus:border-purple-500/30 transition-colors"
          />
        </div>

        {/* Attached Opinion Preview (If any) */}
        {opinionToShare && (
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <img src={opinionToShare.user?.avatar_url} className="w-5 h-5 rounded-full" alt="" />
              <span className="text-white/60 text-xs font-mona font-bold">{opinionToShare.user?.full_name}</span>
            </div>
            <p className="text-white/40 text-xs line-clamp-2 italic">"{opinionToShare.body}"</p>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button 
            onClick={onClose}
            className="px-5 py-2 text-white/40 hover:text-white font-mona text-sm transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleShare}
            disabled={isSubmitting || body.length < 5}
            className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg text-sm transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-3.5 h-3.5" /> Post Now</>}
          </button>
        </div>

      </div>
    </Modal>
  )
}

