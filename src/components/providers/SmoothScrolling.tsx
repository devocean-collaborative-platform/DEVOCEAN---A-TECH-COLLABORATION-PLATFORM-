'use client'

import React, { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import Lenis from 'lenis'

/**
 * Routes where Lenis smooth scrolling is DISABLED.
 * Dashboard / workspace pages have their own scroll containers and complex
 * realtime state — Lenis fighting those causes noticeable frame drops.
 */
const DISABLED_PREFIXES = [
  '/workspace',
  '/dashboard',
  '/profile',
  '/client-portal',
  '/admin',
  '/active-team',
  '/settings',
  '/notifications',
]

function shouldDisableLenis(pathname: string): boolean {
  return DISABLED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

export default function SmoothScrolling({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const lenisRef = useRef<Lenis | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    // Stop & destroy any previous instance first
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (lenisRef.current) {
      lenisRef.current.destroy()
      lenisRef.current = null
    }

    // Skip Lenis on heavy app-interior routes
    if (shouldDisableLenis(pathname)) return

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.0,
      syncTouch: true,
    })

    lenisRef.current = lenis

    function raf(time: number) {
      lenis.raf(time)
      rafRef.current = requestAnimationFrame(raf)
    }

    rafRef.current = requestAnimationFrame(raf)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      lenis.destroy()
      lenisRef.current = null
    }
  }, [pathname])

  return <>{children}</>
}
