"use client"

import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Globe, User, MessageSquare, Shield, Info } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { useRouter } from 'next/navigation'
import BorderGlow from '@/components/ui/BorderGlow'

interface WorkspaceGuidanceModalProps {
  isOpen: boolean
  onClose: () => void
}

export function WorkspaceGuidanceModal({ isOpen, onClose }: WorkspaceGuidanceModalProps) {
  const router = useRouter()

  if (!isOpen) return null

  const steps = [
    {
      icon: <Globe className="w-4 h-4 text-[#00F5FF]" />,
      text: "Go to your required domain project to find potential collaborations."
    },
    {
      icon: <User className="w-4 h-4 text-[#00F5FF]" />,
      text: "If you like a project, navigate to the user's profile directly."
    },
    {
      icon: <MessageSquare className="w-4 h-4 text-[#00F5FF]" />,
      text: "Send a collaboration request including your Team Name and project details."
    },
    {
      icon: <Shield className="w-4 h-4 text-[#00F5FF]" />,
      text: "Upon acceptance, a new encrypted team workspace will be created automatically."
    },
    {
      icon: <Info className="w-4 h-4 text-[#888]" />,
      text: "You can cancel the team request at any time until the member joins the team."
    }
  ]

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/90 backdrop-blur-md"
        />

        {/* Modal Content */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 30 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 30 }}
          className="relative z-10 w-full max-w-md"
        >
          <BorderGlow 
            glowColor="180 100 50" 
            backgroundColor="#050505"
            borderRadius={20}
            glowIntensity={0.6}
            animated={true}
            colors={['#00F5FF', '#7B2FFF', '#00F5FF']}
          >
            <div className="p-6 sm:p-8 flex flex-col items-center text-center">
              {/* Close Button */}
              <button
                onClick={onClose}
                className="absolute top-5 right-5 p-1.5 text-white/30 hover:text-white transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-12 h-12 rounded-xl bg-[#00F5FF]/10 border border-[#00F5FF]/20 flex items-center justify-center mb-6">
                <Globe className="w-6 h-6 text-[#00F5FF]" />
              </div>

              <h2 className="font-lexend font-bold text-2xl text-white mb-3 tracking-tight">
                How to Create a Workspace
              </h2>
              
              <p className="font-lexend text-white/60 text-sm mb-8 max-w-[320px]">
                Follow these steps to establish a secure, encrypted team environment on DEVOCEAN.
              </p>

              {/* Instructions List */}
              <div className="w-full space-y-4 text-left mb-8">
                {steps.map((step, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + idx * 0.1 }}
                    className="flex items-start gap-3.5 p-3.5 rounded-lg bg-white/[0.03] border border-white/[0.05]"
                  >
                    <div className="shrink-0 mt-0.5">
                      {step.icon}
                    </div>
                    <p className="font-lexend text-[13.5px] text-white/90 leading-relaxed">
                      {step.text}
                    </p>
                  </motion.div>
                ))}
              </div>

              <div className="w-full flex flex-col sm:flex-row gap-3">
                <ShinyButton
                  variant="primary"
                  onClick={() => {
                    onClose()
                    router.push('/profession')
                  }}
                  className="flex-1 py-3 text-[14px]"
                >
                  Browse Tech Projects
                </ShinyButton>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-lg font-lexend text-[13px] font-bold text-white/40 hover:text-white hover:bg-white/5 transition-all outline-none"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </BorderGlow>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

