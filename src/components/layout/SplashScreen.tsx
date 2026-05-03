'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { Logo } from '../ui/Logo'

const SplashScreen = ({ onComplete }: { onComplete?: () => void }) => {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((oldProgress) => {
        if (oldProgress === 100) {
          clearInterval(timer)
          return 100
        }
        const diff = Math.random() * 10
        return Math.min(oldProgress + diff, 100)
      })
    }, 100)

    const finishTimer = setTimeout(() => {
      if (onComplete) onComplete()
    }, 1000) // Total duration 1s

    return () => {
      clearInterval(timer)
      clearTimeout(finishTimer)
    }
  }, [onComplete])

  const text = "Collaboration is the future"
  const characters = text.split("")

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.1, filter: 'blur(20px)' }}
      transition={{ duration: 0.8, ease: "easeInOut" }}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0A0A0A] overflow-hidden"
      suppressHydrationWarning
    >
      {/* Smoky Background Effect */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="smoky-blob smoky-blob-purple opacity-20" />
        <div className="smoky-blob smoky-blob-cyan opacity-20" />
        <div className="noise-overlay" />
      </div>

      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ 
          duration: 1, 
          ease: "easeOut",
          delay: 0.2
        }}
        className="relative mb-12 flex flex-col items-center justify-center"
      >
        <Logo size="xl" className="mb-4" />
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="text-cyan-400/60 text-xs font-mono tracking-[0.4em] uppercase"
        >
          Collaboration is the future
        </motion.span>
      </motion.div>

      {/* Loading Bar Section */}
      <div className="absolute bottom-12 w-64 h-[2px] bg-white/10 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.2 }}
          className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
        />
      </div>

      {/* Subtle Glow at bottom */}
      <div className="absolute bottom-0 w-full h-32 bg-gradient-to-t from-brand-purple/5 to-transparent pointer-events-none" />
    </motion.div>
  )
}

export default SplashScreen

