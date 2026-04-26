'use client'

import React, { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import Link from 'next/link'
import Image from 'next/image'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { SmokyBackground } from '@/components/ui/SmokyBackground'
import { createClient } from '@/lib/supabase/client'
import { LaserFlow } from '@/components/ui/LaserFlow'

gsap.registerPlugin(ScrollTrigger)

// Simple char text splitter for GSAP (alternative to premium SplitText)
// NOTE: No inline styles here — that caused SSR/client hydration mismatch.
// GSAP animates FROM {opacity:0, y:60} using fromTo, so the SSR output
// renders visible text that is immediately hidden + animated by GSAP on mount.
const splitText = (text: string) => {
  return text.split('').map((char, i) =>(
    <span key={i} className="inline-block split-char">
      {char === ' ' ? '\u00A0' : char}
    </span>
  ))
}

interface HeroSectionProps {
  teamsFormed: number;
  projectsCount: number;
  usersCount: number;
  collabsCount: number;
}

export function HeroSection({ 
  teamsFormed: initialTeams, 
  projectsCount: initialProjects, 
  usersCount: initialUsers, 
  collabsCount: initialCollabs 
}: HeroSectionProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const headlineRef = useRef<HTMLDivElement>(null)
  const subheadRef = useRef<HTMLParagraphElement>(null)
  const mockupRef = useRef<HTMLDivElement>(null)
  const badgesRef = useRef<HTMLDivElement>(null)

  // Real-time states
  const [teamsFormed, setTeamsFormed] = useState(initialTeams)
  const [projectsCount, setProjectsCount] = useState(initialProjects)
  const [usersCount, setUsersCount] = useState(initialUsers)
  const [collabsCount, setCollabsCount] = useState(initialCollabs)

  // Real-time Fetcher
  const fetchGlobalStats = async () => {
    try {
      const res = await fetch('/api/stats/global')
      if (!res.ok) {
        console.warn('[HERO/STATS] Fetch failed with status:', res.status)
        return
      }
      const data = await res.json()
      if (data.success) {
        setTeamsFormed(data.stats.teamsFormed)
        setProjectsCount(data.stats.projectsCount)
        setUsersCount(data.stats.usersCount)
        setCollabsCount(data.stats.collabsCount)
      }
    } catch (err) {
      console.error('[HERO/STATS] Fetch error:', err)
    }
  }

  // Supabase Realtime Subscription
  useEffect(() => {
    // Only fetch if initial values are zero, otherwise trust the server-side props for the first render
    if (initialTeams === 0 && initialProjects === 0 && initialUsers === 0) {
      fetchGlobalStats()
    }

    const supabase = createClient()
    const channel = supabase
      .channel('global-stats-hero')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workspaces' }, fetchGlobalStats)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'projects' }, fetchGlobalStats)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'users' }, fetchGlobalStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collaboration_requests' }, fetchGlobalStats)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // GSAP Animations
  useGSAP(() => {
    // 1. Headline Stagger — use fromTo so GSAP sets the initial state itself
    // on client only. This prevents the SSR `opacity:0` inline style mismatch.
    gsap.fromTo('.split-char',
      { y: 60, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        ease: 'back.out(1.2)',
        stagger: 0.018,
        delay: 0.2
      }
    )

    // 2. Subhead entrance
    gsap.fromTo(subheadRef.current,
      { x: -60, opacity: 0 },
      { x: 0, opacity: 1, duration: 1, ease: 'power3.out', delay: 0.8 }
    )

  }, { scope: containerRef })

  // Particle Canvas logic (Layer 3)
  useGSAP(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    canvas.width = width
    canvas.height = height

    const particles = Array.from({ length: 100 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2 + 1,
      speedY: Math.random() * 0.5 + 0.1,
      opacity: Math.random() * 0.3 + 0.2
    }))

    const render = () => {
      ctx.clearRect(0, 0, width, height)
      particles.forEach(p => {
        p.y -= p.speedY
        if (p.y < 0) {
          p.y = height
          p.x = Math.random() * width
        }
        ctx.fillStyle = `rgba(0, 212, 255, ${p.opacity})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      })
    }

    gsap.ticker.add(render)
    
    // Handle resize
    const onResize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width
      canvas.height = height
    }
    window.addEventListener('resize', onResize)

    return () => {
      gsap.ticker.remove(render)
      window.removeEventListener('resize', onResize)
    }
  }, [])



  return (
    <section ref={containerRef} className="relative min-h-[65vh] sm:min-h-[80vh] lg:min-h-[110vh] w-full flex items-center overflow-hidden pt-20 sm:pt-28 md:pt-36 lg:pt-48">
      <SmokyBackground />
      
      {/* LaserFlow Background - Focused Center Beam (Searchlight Style) */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-80">
        <LaserFlow 
          color="#00c8ffff"
          fogIntensity={2.5}
          horizontalSizing={0.8} 
          verticalSizing={2.5}
          wispDensity={1.5}
          horizontalBeamOffset={0} 
          verticalBeamOffset={-0.05}
          flowSpeed={0.8}
        />
      </div>
      
      {/* Particle Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-[1]" />
      
      {/* CSS Grid Overlay */}
      <div 
        className="absolute inset-0 pointer-events-none z-[2]"
        style={{
          backgroundImage: 'linear-gradient(rgba(11, 214, 150, 0.06) 2px, transparent 2px), linear-gradient(90deg, rgba(11, 243, 185, 0.06) 2px, transparent 2px)',
          backgroundSize: '40px 40px'
        }}
      />

      {/* Massive Background Glow */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[1000px] h-[700px] bg-brand-purple/20 blur-[120px] rounded-full opacity-50" />
        <div className="absolute bottom-[10%] left-[20%] w-[600px] h-[600px] bg-brand-cyan/10 blur-[100px] rounded-full opacity-30 animate-pulse" />
      </div>

      <div className="max-w-[1600px] mx-auto px-6 w-full relative z-10 flex flex-col items-center">
        {/* Domain Badge - Centered */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex mb-8 sm:mb-10 lg:mb-12 font-lexend text-[11px] sm:text-[13px] font-bold tracking-[0.2em] text-brand-cyan uppercase bg-brand-cyan/5 border border-brand-cyan/20 rounded-full px-5 sm:px-6 py-2 sm:py-2.5 items-center gap-2 order-1"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-brand-cyan animate-pulse" />
          The Web's Premier Tech Collaboration Network
        </motion.div>
        {/* Headline - Centered & Color Coded */}
        <div ref={headlineRef} className="max-w-[95vw] sm:max-w-6xl text-center flex flex-col items-center mb-6 lg:mb-10 order-2">
          <div className="text-[16px] xs:text-[20px] sm:text-[32px] md:text-[40px] lg:text-[42px] xl:text-[48px] 2xl:text-[56px] font-orbitron font-extrabold leading-[1.05] tracking-tight uppercase text-white whitespace-nowrap overflow-visible">
            {splitText('Collaborate. Innovate. Build Future.')}
          </div>
          <div className="text-brand-cyan text-[16px] xs:text-[18px] sm:text-[22px] md:text-[28px] lg:text-[28px] xl:text-[32px] mt-4 tracking-tight font-orbitron font-medium uppercase">
             {splitText('find the best tech partner')}
          </div>
        </div>

        {/* Subhead / Tagline - Centered */}
        <p ref={subheadRef} className="text-white/60 font-lexend text-[15px] sm:text-[18px] xl:text-[22px] max-w-2xl mb-10 lg:mb-14 leading-relaxed text-center font-medium order-3">
          The all-in-one ecosystem for developers, AI engineers, and designers to find verified partners and ship real-world tech products.
        </p>

        {/* CTA Buttons - Centered */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 w-full sm:w-auto mb-16 lg:mb-20 order-5 sm:order-4">
          <Link href="#domains-showcase" className="w-full sm:w-auto">
            <ShinyButton variant="primary" size="xl" className="w-full sm:w-auto font-lexend text-sm sm:text-base px-10 sm:px-12 h-14 sm:h-16 rounded-full shadow-[0_0_50px_rgba(0,200,255,0.3)] border-white/20">
              Start Building Now &rarr;
            </ShinyButton>
          </Link>
          <Link href="#how-it-works" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto h-14 sm:h-16 px-8 sm:px-10 rounded-full font-lexend text-sm sm:text-base font-bold text-white/80 hover:text-white border border-white/10 hover:border-white/20 transition-all hover:bg-white/5 backdrop-blur-md whitespace-nowrap">
              Explore 27 Domains
            </button>
          </Link>
        </div>

        {/* Product Mockup Image */}
        <motion.div
          ref={mockupRef}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 1 }}
          className="relative w-full max-w-[1400px] mt-1 sm:mt-2 md:mt-4 lg:mt-24 aspect-video rounded-2xl overflow-hidden border border-white/10 shadow-[0_0_80px_rgba(0,200,255,0.15)] mb-12 lg:mb-32 flex items-center justify-center bg-black/40 order-4 sm:order-5"
        >
          <Image 
            src="/Screenshot 2026-04-16 031819.png"
            alt="DevSynq Platform Interface"
            fill
            className="object-contain opacity-95 hover:opacity-100 transition-opacity duration-700 p-1 md:p-2"
            priority
          />
          {/* Subtle gradient overlay to merge with laser flow */}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
        </motion.div>

        {/* BOTTOM STRIP: Identity Stripe */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 1 }}
          className="w-full max-w-4xl border-t border-white/5 pt-12 order-6"
        >
          <div className="flex flex-wrap justify-center items-center gap-x-12 sm:gap-x-16 opacity-30 tracking-[0.3em] font-lexend font-black text-xs sm:text-sm uppercase text-white pointer-events-none">
            <span>Collaboration .</span>
            <span>Innovation .</span>
            <span>Build the future</span>
          </div>
        </motion.div>
      </div>

      {/* Under-glow for Section transition */}
      <div className="absolute -bottom-[10%] left-1/2 -translate-x-1/2 w-[80%] h-32 bg-brand-cyan/20 blur-[100px] rounded-full pointer-events-none z-0" />

      {/* Scroll Down Indicator */}
      <motion.div 
        className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none"
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="w-[1px] h-12 bg-gradient-to-b from-brand-cyan to-transparent"></div>
      </motion.div>
    </section>
  )
}

