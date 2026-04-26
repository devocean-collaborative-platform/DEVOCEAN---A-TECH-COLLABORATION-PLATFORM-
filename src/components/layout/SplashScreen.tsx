'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'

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
    }, 3000) // Total duration 3s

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

      {/* Logo Section */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ 
          duration: 1, 
          ease: "easeOut",
          delay: 0.2
        }}
        className="relative w-48 h-48 mb-12"
      >
        <Image
          src="/devsynqlogo.png"
          alt="DEVSYNQ Logo"
          fill
          sizes="(max-width: 768px) 192px, 192px"
          className="object-contain"
          priority
        />
        <div className="absolute inset-0 bg-brand-purple/20 blur-3xl rounded-full -z-10 animate-pulse" />
      </motion.div>

      {/* Text Section */}
      <div className="flex flex-wrap justify-center gap-[0.2em] mb-12 px-6 text-center">
        {characters.map((char, index) => (
          <motion.span
            key={index}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration: 0.5,
              delay: 0.5 + index * 0.05,
              ease: [0.215, 0.61, 0.355, 1],
            }}
            className="text-white text-xl md:text-2xl font-lexend tracking-tight"
          >
            {char === " " ? "\u00A0" : char}
          </motion.span>
        ))}
      </div>

      {/* Loading Bar Section */}
      <div className="absolute bottom-12 w-64 h-[2px] bg-white/10 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.2 }}
          className="h-full bg-gradient-to-r from-brand-purple to-cyan-400 shadow-[0_0_10px_rgba(123,47,255,0.5)]"
        />
      </div>

      {/* Subtle Glow at bottom */}
      <div className="absolute bottom-0 w-full h-32 bg-gradient-to-t from-brand-purple/5 to-transparent pointer-events-none" />
    </motion.div>
  )
}

export default SplashScreen

