'use client'

import React, { useState, useEffect } from 'react'
import { MessageSquarePlus, Star, Loader2 } from 'lucide-react'
import { PlatformReviewPopup } from '../reviews/PlatformReviewPopup'

interface ReviewTriggerProps {
  role?: string
}

export function ReviewTrigger({ role = 'client' }: ReviewTriggerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [sessionRecordId, setSessionRecordId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Pre-fetch session record on mount
  useEffect(() => {
    async function initSession() {
      try {
        const res = await fetch('/api/review-session/check', { cache: 'no-store' })
        const data = await res.json()
        if (data.sessionRecordId) {
          setSessionRecordId(data.sessionRecordId)
        }
      } catch (err) {
        console.error('Failed to pre-fetch review session:', err)
      }
    }
    initSession()
  }, [])

  const handleOpen = async () => {
    if (sessionRecordId) {
      setIsOpen(true)
      return
    }

    // If still loading or failed, try one last time
    setIsLoading(true)
    try {
      const res = await fetch('/api/review-session/check', { cache: 'no-store' })
      const data = await res.json()
      if (data.sessionRecordId) {
        setSessionRecordId(data.sessionRecordId)
        setIsOpen(true)
      } else {
        // Even if we can't get a session ID, we might want to show the popup 
        // and let the submit API handle the final validation (though it needs a UUID)
        // For now, let's at least try to show it if we have something
        setIsOpen(true)
      }
    } catch (err) {
      console.error('Failed to initialize review session:', err)
      // Show it anyway, might work if session is created on backend during submit?
      // Actually /submit needs the ID.
      setIsOpen(true)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
    <div className="flex flex-col items-center gap-4 mt-12 pb-10">
      <button
        onClick={handleOpen}
        disabled={isLoading}
        className="px-6 py-2.5 rounded-xl bg-slate-950 text-white text-[9px] font-black uppercase tracking-[0.2em] 
          border-t border-white/10 hover:border-white/20 transition-all 
          shadow-[0_8px_20px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.15)]
          group relative overflow-hidden hover:scale-105 active:scale-95 disabled:opacity-50"
      >
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.08] to-transparent -translate-x-full group-hover:animate-shimmer" />
        <span className="relative z-10 flex items-center gap-2">
          {isLoading ? (
            <Loader2 className="w-3 h-3 animate-spin text-purple-400" />
          ) : (
            <Star className="w-3 h-3 text-amber-400 fill-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
          )}
          REVIEW DEVOCEAN
        </span>
        {/* 3D Depth Layer */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
      </button>

      <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-400 flex items-center gap-2 opacity-50">
        Share your experience
      </p>
    </div>

      <PlatformReviewPopup
        isOpen={isOpen}
        sessionRecordId={sessionRecordId || ''}
        onClose={() => setIsOpen(false)}
        hasReviewedBefore={false}
        isManual={true}
        role={role}
      />
    </>
  )
}
