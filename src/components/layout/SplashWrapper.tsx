'use client'

import React, { useState, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import SplashScreen from './SplashScreen'

export default function SplashWrapper({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)
  const [showSplash, setShowSplash] = useState(true)

  useEffect(() => {
    setMounted(true)
    const hasSeenSplash = sessionStorage.getItem('devocean_splash_seen')
    if (hasSeenSplash) {
      setShowSplash(false)
    }
  }, [])

  const handleSplashComplete = () => {
    setShowSplash(false)
    sessionStorage.setItem('devocean_splash_seen', 'true')
  }


  return (
    <>
      <AnimatePresence mode="wait">
        {showSplash && (
          <SplashScreen onComplete={handleSplashComplete} />
        )}
      </AnimatePresence>
      <div 
        suppressHydrationWarning
        className={`transition-opacity duration-500 ${mounted && !showSplash ? 'opacity-100' : 'opacity-0'} ${showSplash ? 'pointer-events-none' : 'pointer-events-auto'}`}
      >
        {children}
      </div>
    </>
  )
}
