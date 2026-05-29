'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import BorderGlow from '@/components/ui/BorderGlow'

interface FreeWelcomePopupProps {
  isOpen: boolean
  onClose: () => void
}

export function FreeWelcomePopup({ isOpen, onClose }: FreeWelcomePopupProps) {
  const router = useRouter()
  const { isSignedIn } = useAuth()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Hide the navbar and lock scroll globally while popup is open
  useEffect(() => {
    const header = document.querySelector('header')
    if (isOpen) {
      if (header) {
        header.style.opacity = '0'
        header.style.pointerEvents = 'none'
      }
      document.body.style.overflow = 'hidden'
    } else {
      if (header) {
        header.style.opacity = '1'
        header.style.pointerEvents = 'auto'
      }
      document.body.style.overflow = 'unset'
    }
    return () => {
      if (header) {
        header.style.opacity = '1'
        header.style.pointerEvents = 'auto'
      }
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  if (!mounted) return null

  const handleProceed = () => {
    onClose()
    setTimeout(() => {
      router.push(isSignedIn ? '/home' : '/signup')
    }, 300)
  }

  const content = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-auto">
          {/* Backdrop - Clicking anywhere closes the popup */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-[#000000]/98 backdrop-blur-3xl cursor-pointer"
            onClick={onClose}
          />

          {/* Modal Content */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-[500px] mx-4"
            onClick={(e) => e.stopPropagation()} // Prevent closing when clicking the card itself
          >
            <BorderGlow 
              glowColor="180 100 70" 
              backgroundColor="#0A0A0A"
              borderRadius={24}
              glowIntensity={0.6}
              animated={true}
              colors={['#00F5FF', '#FFFFFF', '#00F5FF']}
            >
              <div className="flex flex-col p-8 sm:p-10">
                {/* Header/Icon */}
                <div className="flex justify-center mb-8">
                  <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center relative group">
                    <Sparkles className="text-cyan-400 w-8 h-8 transition-transform group-hover:scale-110" />
                    <div className="absolute inset-0 bg-cyan-400/20 blur-xl rounded-full opacity-50" />
                  </div>
                </div>

                {/* Text Content */}
                <div className="text-center mb-8">
                  <h2 className="font-lexend font-bold text-[28px] sm:text-[32px] text-white leading-tight mb-4 tracking-tight">
                    Welcome to DEVOCEAN
                  </h2>
                  <p className="font-mona text-[16px] text-white/70 leading-relaxed">
                    You are all set! You can proceed with our <span className="text-cyan-400 font-bold">Free Tier</span> to explore the platform and find your next tech team.
                  </p>
                </div>

                {/* Key Benefits */}
                <div className="space-y-4 mb-10 text-sm">
                  <div className="p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 flex items-start gap-4 transition-colors hover:bg-white/[0.07]">
                    <CheckCircle2 className="text-cyan-400 w-5 h-5 sm:w-6 sm:h-6 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-lexend font-bold text-white text-[14px] sm:text-[15px]">Free Tier Features</h4>
                      <ul className="font-mona text-[12px] sm:text-[13px] text-[#888888] list-disc list-inside mt-1 space-y-1">
                        <li>2 project uploads / month</li>
                        <li>Unlimited opinions sharing</li>
                        <li>Unlimited team members</li>
                        <li>10 proposal submissions / month</li>
                        <li>Follow unlimited developers</li>
                      </ul>
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10 flex items-start gap-4 transition-colors hover:bg-white/[0.07]">
                    <Sparkles className="text-purple-400 w-5 h-5 sm:w-6 sm:h-6 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-lexend font-bold text-purple-400 text-[14px] sm:text-[15px]">Maximize Your Potential</h4>
                      <p className="font-mona text-[11px] sm:text-[12px] text-[#A0A0A0]">
                        <span className="font-bold">BUY SUBSCRIPTION FOR BETTER ACCESSIBILITY</span> ON THE DEVOCEAN PLATFORM TO UNLOCK UNLIMITED NETWORKING.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-4">
                  <button
                    onClick={handleProceed}
                    className="w-full h-14 bg-white text-black font-lexend font-bold text-[16px] rounded-xl flex items-center justify-center gap-2 transition-transform active:scale-[0.98] hover:bg-cyan-50"
                  >
                    Proceed to Dashboard <ArrowRight size={18} />
                  </button>
                  
                  <button
                    onClick={onClose}
                    className="font-mona text-[14px] text-[#555555] hover:text-[#888888] transition-colors"
                  >
                    Explore Pricing Further
                  </button>
                </div>

                {/* Close Button Top Right */}
                <button
                  onClick={onClose}
                  className="absolute top-6 right-6 p-2 text-[#444444] hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </BorderGlow>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )

  return createPortal(content, document.body)
}

