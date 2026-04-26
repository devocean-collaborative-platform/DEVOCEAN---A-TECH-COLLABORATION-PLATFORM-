'use client'

import React from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface ProfileImageOverlayProps {
  isOpen: boolean
  onClose: () => void
  imageUrl: string
  userName: string
}

export function ProfileImageOverlay({ isOpen, onClose, imageUrl, userName }: ProfileImageOverlayProps) {
  // Lock scroll when open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 w-full h-full z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md"
          onClick={onClose}
        >
          {/* Image Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", damping: 30, stiffness: 400 }}
            className="relative w-[300px] h-[300px] sm:w-[350px] sm:h-[350px] flex items-center justify-center pointer-events-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full h-full rounded-full border-[6px] border-white/10 shadow-[0_0_80px_rgba(0,0,0,0.8)] overflow-hidden bg-[#050505] relative pointer-events-auto">
              <Image
                src={imageUrl}
                alt={userName}
                fill
                className="object-cover rounded-full"
                priority
              />
            </div>
            
            {/* User Name Label */}
            <div className="absolute -bottom-14 left-0 right-0 text-center pointer-events-none">
              <h3 className="text-white font-black text-[11px] sm:text-[13px] tracking-[0.4em] uppercase opacity-30">
                {userName}
              </h3>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

