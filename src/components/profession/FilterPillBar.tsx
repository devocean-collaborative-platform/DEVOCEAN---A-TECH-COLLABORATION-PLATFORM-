'use client'

import React, { useRef, useState, useEffect } from 'react'
import { Domain } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'

interface FilterPillBarProps {
  domain: Domain
  activeSubdomain: string | null
  onSubdomainSelect: (subdomain: string | null) => void
  className?: string
}

export default function FilterPillBar({ 
  domain, 
  activeSubdomain, 
  onSubdomainSelect,
  className 
}: FilterPillBarProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current
      setCanScrollLeft(scrollLeft > 0)
      setCanScrollRight(Math.ceil(scrollLeft + clientWidth) < scrollWidth)
    }
  }

  useEffect(() => {
    checkScroll()
    window.addEventListener('resize', checkScroll)
    return () => window.removeEventListener('resize', checkScroll)
  }, [domain])

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -200 : 200
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' })
    }
  }

  return (
    <div className={cn("sticky top-20 z-40 bg-[#1b1b20]/80 backdrop-blur-xl border-y border-white/5 py-4", className)}>
      <div className="container mx-auto px-4 relative flex items-center">
        
        {/* Left gradient/scroll button */}
        {canScrollLeft && (
          <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-[#0a0a0a] to-transparent z-10 flex items-center px-2">
            <button 
              onClick={() => scroll('left')}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              &larr;
            </button>
          </div>
        )}

        <div 
          ref={scrollContainerRef}
          onScroll={checkScroll}
          className="flex items-center gap-3 overflow-x-auto no-scrollbar scroll-smooth w-full px-2"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <button
            onClick={() => onSubdomainSelect(null)}
            className={cn(
              "whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-all duration-300",
              activeSubdomain === null 
                ? "text-white" 
                : "text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 border border-transparent"
            )}
            style={activeSubdomain === null ? {
              backgroundColor: `${domain.accentColor}20`,
              borderColor: `${domain.accentColor}50`,
              borderWidth: 1,
              borderStyle: 'solid',
              boxShadow: `0 0 15px ${domain.accentColor}30`
            } : undefined}
          >
            All Projects
          </button>

          {domain.subdomains.map((subdomain) => (
            <button
              key={subdomain}
              onClick={() => onSubdomainSelect(subdomain)}
              className={cn(
                "whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-all duration-300",
                activeSubdomain === subdomain
                  ? "text-white shadow-lg"
                  : "text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 border border-transparent"
              )}
              style={activeSubdomain === subdomain ? {
                backgroundColor: `${domain.accentColor}20`,
                borderColor: `${domain.accentColor}50`,
                borderWidth: 1,
                borderStyle: 'solid',
                boxShadow: `0 0 15px ${domain.accentColor}30`
              } : undefined}
            >
              {subdomain}
            </button>
          ))}
        </div>

        {/* Right gradient/scroll button */}
        {canScrollRight && (
          <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#0a0a0a] to-transparent z-10 flex items-center justify-end px-2">
            <button 
              onClick={() => scroll('right')}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              &rarr;
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

