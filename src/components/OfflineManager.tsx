'use client'

import React, { useState, useEffect } from 'react'
import { WifiOff, AlertTriangle, RefreshCcw } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export function OfflineManager() {
  const [isOnline, setIsOnline] = useState(true)
  const [initialLoadOffline, setInitialLoadOffline] = useState(false)

  useEffect(() => {
    // Check initial state
    if (typeof navigator !== 'undefined') {
      const currentlyOnline = navigator.onLine
      setIsOnline(currentlyOnline)
      if (!currentlyOnline) {
        setInitialLoadOffline(true)
      }
    }

    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (isOnline && !initialLoadOffline) {
    return null
  }

  // If initially loaded offline and still offline, show full screen block
  if (!isOnline && initialLoadOffline) {
    return (
      <div className="fixed inset-0 z-[100000] flex flex-col items-center justify-center bg-[#050505] overflow-hidden p-6 text-center">
        {/* Animated Background Elements */}
        <div className="absolute top-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-brand-red opacity-[0.03] blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-brand-red opacity-[0.03] blur-[120px] animate-pulse" />

        <div className="relative z-10 w-full max-w-lg mx-auto flex flex-col items-center">
          <div className="relative w-48 h-48 sm:w-64 sm:h-64 mb-8">
            <div className="absolute inset-0 bg-brand-red/20 blur-3xl rounded-full" />
            <img 
              src="/offline_illustration.jpg" 
              alt="Offline Illustration" 
              className="w-full h-full object-cover rounded-3xl shadow-[0_0_40px_rgba(255,51,102,0.15)] ring-1 ring-white/10" 
            />
          </div>
          
          <h1 className="font-lexend font-bold text-3xl md:text-4xl text-white mb-4 tracking-tight">
            No Internet Connection
          </h1>
          <p className="font-mona text-base text-white/50 mb-8 max-w-sm mx-auto leading-relaxed">
            Nebula requires an active internet connection to sync your workspace and keep everything up to date.
          </p>
          
          <button 
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-6 py-3 bg-white hover:bg-white/90 text-black font-lexend font-bold text-sm rounded-xl transition-all hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.2)]"
          >
            <RefreshCcw className="w-4 h-4" />
            Try Again
          </button>
        </div>
      </div>
    )
  }

  // If lost connection while already inside, show professional top banner
  return (
    <AnimatePresence>
      {!isOnline && !initialLoadOffline && (
        <motion.div 
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: "spring", damping: 20, stiffness: 100 }}
          className="fixed top-0 left-0 right-0 z-[100000] flex justify-center p-4 pointer-events-none"
        >
          <div className="pointer-events-auto flex items-center gap-3 px-5 py-3 bg-[#110505] border border-brand-red/30 rounded-2xl shadow-[0_10px_40px_rgba(255,51,102,0.15)] backdrop-blur-xl max-w-[90vw]">
            <div className="w-8 h-8 rounded-full bg-brand-red/20 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-brand-red" />
            </div>
            <div>
              <p className="font-lexend font-bold text-sm text-white leading-tight">Connection Lost</p>
              <p className="font-mona text-[11px] text-white/60">You are currently offline. Changes may not be saved.</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
