"use client"

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2 } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface CreateWorkspaceModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export function CreateWorkspaceModal({ isOpen, onClose, onSuccess }: CreateWorkspaceModalProps) {
  const [name, setName] = useState('')
  const [techDomain, setTechDomain] = useState('')
  const [projectType, setProjectType] = useState<'personal' | 'open_source' | 'startup_equity' | 'freelance' | 'hackathon'>('personal')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !techDomain.trim()) {
      toast.error('Please fill in all required fields.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          tech_domain: techDomain,
          project_type: projectType,
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to create workspace')
      }

      toast.success('Workspace created successfully!')
      onSuccess()
      onClose()
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />

        {/* Modal Content */}
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="absolute bottom-0 left-0 right-0 sm:relative sm:bottom-auto sm:left-auto sm:right-auto z-10 w-full sm:max-w-[300px] bg-[#0A0A0A] sm:border border-t border-white/[0.06] sm:rounded-2xl rounded-t-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] sm:max-h-none"
        >
          {/* Sticky Top Bar */}
          <div className="sticky top-0 bg-[#0A0A0A] z-20 flex items-center justify-between px-3 sm:px-5 py-2 sm:py-3 border-b border-white/[0.06] shrink-0">
            <h2 className="font-lexend font-bold text-[10px] sm:text-[12px] text-white">Create New Workspace</h2>
            <button
              onClick={onClose}
              className="p-2 text-white/40 hover:text-white hover:bg-white/5 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto w-full">
          <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3 sm:space-y-4">
            <div className="space-y-1">
              <label className="text-[9px] sm:text-[10px] font-mona text-white/60">Team / Workspace Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Project DEVOCEAN Front-end"
                maxLength={80}
                className="w-full bg-white/5 border border-white/[0.06] rounded-md px-3 py-1.5 min-h-[28px] sm:min-h-[32px] text-[10px] sm:text-[11px] text-white placeholder:text-white/20 focus:outline-none focus:border-[#7B2FFF] transition-all font-mona"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[9px] sm:text-[10px] font-mona text-white/60">Tech Domain *</label>
              <input
                type="text"
                value={techDomain}
                onChange={(e) => setTechDomain(e.target.value)}
                placeholder="e.g. Web Development"
                maxLength={100}
                className="w-full bg-white/5 border border-white/[0.06] rounded-md px-3 py-1.5 min-h-[28px] sm:min-h-[32px] text-[10px] sm:text-[11px] text-white placeholder:text-white/20 focus:outline-none focus:border-[#7B2FFF] transition-all font-mona"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[9px] sm:text-[10px] font-mona text-white/60">Project Type *</label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value as any)}
                className="w-full bg-white/5 border border-white/[0.06] rounded-md px-3 py-1.5 min-h-[28px] sm:min-h-[32px] text-[10px] sm:text-[11px] text-white focus:outline-none focus:border-[#7B2FFF] transition-all font-mona appearance-none"
                required
              >
                <option value="personal" className="bg-[#0A0A0A]">Personal / Side Project</option>
                <option value="open_source" className="bg-[#0A0A0A]">Open Source</option>
                <option value="startup_equity" className="bg-[#0A0A0A]">Startup / Equity</option>
                <option value="freelance" className="bg-[#0A0A0A]">Freelance / Paid</option>
                <option value="hackathon" className="bg-[#0A0A0A]">Hackathon</option>
              </select>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row justify-end gap-2 pb-6 sm:pb-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[30px] sm:min-h-[32px] rounded-lg font-mona text-[9px] sm:text-[10px] font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors w-full sm:w-auto"
              >
                Cancel
              </button>
              <ShinyButton
                variant="primary"
                type="submit"
                disabled={isSubmitting || !name.trim() || !techDomain.trim()}
                className="disabled:opacity-50 min-w-[80px] min-h-[30px] sm:min-h-[32px] text-[9px] sm:text-[10px] w-full sm:w-auto px-4 py-2"
              >
                {isSubmitting ? <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin mx-auto" /> : 'Create'}
              </ShinyButton>
            </div>
          </form>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

