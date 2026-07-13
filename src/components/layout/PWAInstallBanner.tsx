'use client'

import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [isInstalling, setIsInstalling] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)
  const [isMobileOrTablet, setIsMobileOrTablet] = useState(false)

  useEffect(() => {
    // Only show on mobile/tablet (max width ~1024px)
    const checkDevice = () => {
      setIsMobileOrTablet(window.innerWidth < 1024)
    }
    checkDevice()
    window.addEventListener('resize', checkDevice)
    return () => window.removeEventListener('resize', checkDevice)
  }, [])

  useEffect(() => {
    // Check if already dismissed or installed
    const dismissed = sessionStorage.getItem('pwa_banner_dismissed')
    if (dismissed) {
      setIsDismissed(true)
      return
    }

    // Check if already running as installed PWA
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone === true
    if (isStandalone) {
      setIsDismissed(true)
      return
    }

    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setIsVisible(true)
    }

    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    setIsInstalling(true)
    try {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setIsVisible(false)
        setIsDismissed(true)
        sessionStorage.setItem('pwa_banner_dismissed', 'true')
      }
    } catch (err) {
      console.error('PWA install error:', err)
    } finally {
      setIsInstalling(false)
    }
  }

  const handleDismiss = () => {
    setIsVisible(false)
    setIsDismissed(true)
    sessionStorage.setItem('pwa_banner_dismissed', 'true')
  }

  // Only render on mobile/tablet
  if (!isMobileOrTablet || isDismissed || !isVisible) return null

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className="fixed top-0 left-0 right-0 z-[9999] lg:hidden"
        >
          <div className="bg-[#1a1a2e] border-b border-white/10 px-4 py-3 flex items-center gap-3 shadow-lg shadow-black/40">
            {/* App Icon */}
            <div className="w-11 h-11 rounded-xl bg-brand-purple/20 border border-brand-purple/30 flex-shrink-0 overflow-hidden flex items-center justify-center">
              <img
                src="/logo-original.png"
                alt="DEVOCEAN"
                className="w-8 h-8 object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none'
                }}
              />
            </div>

            {/* App Info */}
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-white font-lexend truncate">Install DEVOCEAN</p>
              <p className="text-[11px] text-white/50 font-mona truncate">devocean.io</p>
            </div>

            {/* Install Button */}
            <button
              onClick={handleInstall}
              disabled={isInstalling}
              className="flex-shrink-0 px-4 py-1.5 rounded-full bg-brand-purple text-white text-[13px] font-semibold font-lexend hover:bg-brand-purple/90 active:scale-95 transition-all disabled:opacity-70"
            >
              {isInstalling ? '...' : 'Install'}
            </button>

            {/* Dismiss */}
            <button
              onClick={handleDismiss}
              className="flex-shrink-0 p-1.5 text-white/40 hover:text-white transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
