'use client'

import { usePathname } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { useAuth as useClerkAuth } from '@clerk/nextjs'
import { useAuth } from '@/hooks/useAuth'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import dynamic from 'next/dynamic'
const PlatformReviewPopup = dynamic(() => import('@/components/reviews/PlatformReviewPopup').then(mod => mod.PlatformReviewPopup), { ssr: false })

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // ─── Critical: Mount the custom useAuth hook here so it fetches the user
  // profile from Supabase and populates the Zustand store on EVERY main page.
  // Without this, components (Navbar, RoleGuard, etc.) read stale persisted
  // data and all users incorrectly appear as 'developer'.
  useAuth()
  const { isLoaded, userId } = useClerkAuth()
  
  // Platform Review State
  const [showReviewPopup, setShowReviewPopup] = useState(false)
  const [sessionRecordId, setSessionRecordId] = useState('')
  const [hasReviewedBefore, setHasReviewedBefore] = useState(false)
  const checkedReviewForUserId = useRef<string | null | undefined>(null)

  
  // Hide footer inside specific workspace interiors and on profile/profession/project pages
  const isWorkspaceInterior = pathname?.startsWith('/active-team/') && pathname?.split('/').filter(Boolean).length > 1
  const isAIAnalysisPage = pathname?.includes('/analyze/')
  const isProfilePage = pathname?.startsWith('/profile')
  const isOpinionsPage = pathname?.startsWith('/opinions')
  const isProfessionPage = pathname?.startsWith('/profession')
  const isProjectDetailPage = pathname?.startsWith('/projects/')
  const isClientReach = pathname?.startsWith('/client-reach')
  const isClientPortal = pathname?.startsWith('/client-portal')
  
  const shouldHideFooter = isWorkspaceInterior || isProfilePage || isOpinionsPage || isProfessionPage || isProjectDetailPage || isAIAnalysisPage || isClientReach || isClientPortal
  const shouldHideNavbar = isWorkspaceInterior || isAIAnalysisPage

  useEffect(() => {
    // Wait for auth to be ready
    if (!isLoaded) return

    // Not logged in — clear states
    if (!userId) {
      setShowReviewPopup(false)
      setSessionRecordId('')
      checkedReviewForUserId.current = null
      return
    }

    // --- PLATFORM REVIEW CHECK ---
    async function checkReviewSession() {
      if (checkedReviewForUserId.current === userId) return
      checkedReviewForUserId.current = userId

      try {
        const res = await fetch('/api/review-session/check', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()

        if (data.showPopup && data.sessionRecordId) {
          setSessionRecordId(data.sessionRecordId)
          setHasReviewedBefore(!!data.hasReviewedBefore)
          
          setTimeout(() => {
            setShowReviewPopup(true)
          }, 1500)
        }
      } catch (err) {
        console.error('[layout] Failed to check review session:', err)
      }
    }

    // Run checks
    checkReviewSession()

  }, [isLoaded, userId])

  // ── Global event reminder processor (any logged-in page) ─────────────────
  useEffect(() => {
    if (!isLoaded || !userId) return

    const processReminders = () => {
      if (document.visibilityState !== 'visible') return
      fetch('/api/event-reminders/process', { method: 'POST' }).catch(() => {})
    }

    processReminders()
    const interval = setInterval(processReminders, 60 * 1000)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') processReminders()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [isLoaded, userId])

  return (
    <div className="flex flex-col min-h-screen">
      {!shouldHideNavbar && <Navbar />}
      <main className="flex-1">
        {children}
      </main>
      {!shouldHideFooter && <Footer />}

      <PlatformReviewPopup
        isOpen={showReviewPopup}
        sessionRecordId={sessionRecordId}
        onClose={() => setShowReviewPopup(false)}
        hasReviewedBefore={hasReviewedBefore}
      />
    </div>
  )
}

