'use client'

import React, { useEffect, useRef } from 'react'

export function SmokyBackground() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Standard CSS animation logic is handled in smoky.css.
    // If we were adding GSAP, we'd mount standard scrollTriggers or timelines here.
    // But since `smoky.css` currently defines native CSS keyframes (which perform 
    // better on mobile devices without Javascript layout trashing), we just mount the 
    // markup here to hook into the CSS rules defined earlier.
  }, [])

  return (
    <div 
      ref={containerRef}
      className="fixed inset-0 w-screen h-screen overflow-hidden z-[-10] pointer-events-none bg-black"
    >
      <div className="noise-overlay" />
      
      {/* 
        Using native animated CSS blobs defined in smoky.css
        These utilize blur + multiple gradient mixes + hardware accelerated transforms.
      */}
      <div className="smoky-blob smoky-blob-purple" />
      <div className="smoky-blob smoky-blob-cyan" />
      <div className="smoky-blob smoky-blob-blue" />
    </div>
  )
}

