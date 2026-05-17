'use client'

import React, { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { LogOut, X, AlertTriangle, Loader2 } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'

interface LeaveWorkspaceModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  workspaceName: string
  currentUserRole: string
}

export function LeaveWorkspaceModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  currentUserRole
}: LeaveWorkspaceModalProps) {
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleLeaveRequest = async () => {
    if (message.length < 10) {
      toast.error('Please provide a clearer reason (min 10 chars)')
      return
    }
    
    setIsLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/leave-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      })
      
      const d = await res.json()
      if (!res.ok) throw new Error(d.message || 'Failed to request leave')
      
      toast.success('Leave request sent to owner.')
      onClose()
      setMessage('')
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-md z-[1000]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[420px] bg-[#141414] border border-white/10 rounded-[24px] p-8 z-[1001] shadow-2xl font-mona animate-in fade-in zoom-in-95 duration-200">
          <div className="space-y-6">
            <div className="flex gap-4">
              <div className="w-12 h-12 bg-brand-red/10 rounded-2xl flex items-center justify-center shrink-0">
                <LogOut className="w-6 h-6 text-brand-red" />
              </div>
              <div>
                <Dialog.Title className="text-xl font-bold text-white">
                  {currentUserRole === 'admin' ? "Leave Admin Role" : "Leave Team"}
                </Dialog.Title>
                <Dialog.Description className="text-sm text-white/40 mt-1">
                  {currentUserRole === 'admin' 
                    ? "Step down from your administrative position. The workspace owner will be notified to reassign your role."
                    : "Your leave request will be sent to the workspace authorities for approval."}
                </Dialog.Description>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[11px] font-jetbrains text-white/30 uppercase tracking-widest font-bold">
                Reason for Leaving
              </label>
              <textarea
                autoFocus
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-red h-32 resize-none text-[14px] placeholder-white/10"
                placeholder="Please explain why you need to leave the team..."
              />
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-brand-red/5 border border-brand-red/10">
              <AlertTriangle className="w-4 h-4 text-brand-red shrink-0" />
              <p className="text-[11px] text-brand-red/80 leading-relaxed font-mona">
                Your contributions and metadata will remain, but you will lose access once approved.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={onClose}
                className="h-11 rounded-xl bg-white/5 text-white/70 hover:bg-white/10 transition-colors font-bold text-[13px]"
              >
                Cancel
              </button>
              <ShinyButton
                variant="danger"
                onClick={handleLeaveRequest}
                disabled={isLoading || message.trim().length < 10}
                className="h-11"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  currentUserRole === 'admin' ? 'Leave Admin Role' : 'Send Request'
                )}
              </ShinyButton>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/20 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
