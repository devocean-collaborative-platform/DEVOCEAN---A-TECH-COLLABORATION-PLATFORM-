'use client'

import React, { useEffect, useRef, useState } from 'react'

const PULL_THRESHOLD = 80 // px needed to trigger refresh
const MAX_PULL = 120      // max pull distance shown

/**
 * Returns true if the element OR any of its scrollable ancestors
 * has scrolled content above the current view (scrollTop > 0).
 * We walk up the DOM from the touch target and check each scrollable parent.
 */
function isAnyScrollableParentScrolled(target: EventTarget | null): boolean {
  let el = target as HTMLElement | null
  while (el && el !== document.documentElement) {
    const style = window.getComputedStyle(el)
    const overflowY = style.overflowY
    const isScrollable =
      (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight
    if (isScrollable && el.scrollTop > 0) {
      return true
    }
    el = el.parentElement
  }
  // Also check the window itself
  return window.scrollY > 0
}

export function PullToRefresh() {
  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const startYRef = useRef<number | null>(null)
  const isPullingRef = useRef(false)
  const touchTargetRef = useRef<EventTarget | null>(null)

  useEffect(() => {
    // Only enable on touch devices
    if (!('ontouchstart' in window)) return

    const onTouchStart = (e: TouchEvent) => {
      touchTargetRef.current = e.target
      // Only begin pull tracking if NO scrollable parent has been scrolled
      if (!isAnyScrollableParentScrolled(e.target)) {
        startYRef.current = e.touches[0].clientY
        isPullingRef.current = true
      } else {
        isPullingRef.current = false
        startYRef.current = null
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!isPullingRef.current || startYRef.current === null) return

      // Cancel pull if the user is now inside a scrolled container
      if (isAnyScrollableParentScrolled(touchTargetRef.current)) {
        isPullingRef.current = false
        setPullDistance(0)
        return
      }

      const delta = e.touches[0].clientY - startYRef.current
      if (delta > 0) {
        // Prevent native overscroll while we handle this
        e.preventDefault()
        const capped = Math.min(delta, MAX_PULL)
        setPullDistance(capped)
      } else {
        // Scrolling up (towards top) — user is scrolling content, not pulling
        setPullDistance(0)
      }
    }

    const onTouchEnd = () => {
      if (!isPullingRef.current) return
      isPullingRef.current = false
      if (pullDistance >= PULL_THRESHOLD) {
        setIsRefreshing(true)
        setPullDistance(60)
        setTimeout(() => {
          window.location.reload()
        }, 500)
      } else {
        setPullDistance(0)
      }
      startYRef.current = null
      touchTargetRef.current = null
    }

    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    document.addEventListener('touchend', onTouchEnd, { passive: true })

    return () => {
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('touchend', onTouchEnd)
    }
  }, [pullDistance])

  if (pullDistance === 0 && !isRefreshing) return null

  const progress = Math.min(pullDistance / PULL_THRESHOLD, 1)
  const rotate = progress * 360

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[999] flex items-center justify-center pointer-events-none"
      style={{ height: `${pullDistance}px`, transition: isRefreshing ? 'height 0.2s ease' : 'none' }}
    >
      <div
        className="flex flex-col items-center gap-1"
        style={{ opacity: progress, transform: `translateY(${Math.min(pullDistance * 0.4, 24)}px)` }}
      >
        {/* Spinner */}
        <div
          className="w-7 h-7 rounded-full border-2 border-cyan-400/30 border-t-cyan-400"
          style={{
            transform: `rotate(${isRefreshing ? 'none' : `${rotate}deg`})`,
            animation: isRefreshing ? 'spin 0.6s linear infinite' : 'none',
          }}
        />
        {!isRefreshing && progress < 1 && (
          <span className="text-[9px] font-bold text-cyan-400/60 uppercase tracking-widest font-lexend">
            Pull to refresh
          </span>
        )}
        {(isRefreshing || progress >= 1) && (
          <span className="text-[9px] font-bold text-cyan-400 uppercase tracking-widest font-lexend">
            Refreshing…
          </span>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
