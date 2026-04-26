'use client'

import React, { useState, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import SplashScreen from './SplashScreen'

const SplashWrapper = ({ children }: { children: React.ReactNode }) => {
  const [showSplash, setShowSplash] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // To prevent hydration mismatch, we don't render anything on the server
  // that depends on the dynamic showSplash state.
  if (!mounted) {
    return null
  }

  return (
    <>
      <AnimatePresence mode="wait">
        {showSplash && (
          <SplashScreen key="splash" onComplete={() => setShowSplash(false)} />
        )}
      </AnimatePresence>
      <div 
        className={`transition-opacity duration-1000 ${showSplash ? 'opacity-0' : 'opacity-100'}`}
      >
        {!showSplash && children}
      </div>
    </>
  )
}

export default SplashWrapper

