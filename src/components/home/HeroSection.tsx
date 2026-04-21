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
    <section ref={containerRef} className="relative min-h-[100vh] w-full flex items-center overflow-hidden pt-40 md:pt-48">
      <SmokyBackground />
      
      {/* LaserFlow Background - Focused Center Beam */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-60">
        <LaserFlow 
          color="#00c8ffff"
          fogIntensity={2}
          horizontalSizing={1.4} 
          verticalSizing={1.5}
          wispDensity={2}
          horizontalBeamOffset={0} 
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

      <div className="max-w-[1600px] mx-auto px-6 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-8 items-center text-center lg:text-left">
          
          {/* LEFT: Text Section - NOW FIRST ON ALL DEVICES */}
          <div className="flex flex-col items-center lg:items-start order-1">
            {/* Domain Badge - NOW VISIBLE EVERYWHERE AT TOP */}
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex mb-6 lg:mb-8 font-lexend text-[11px] sm:text-[13px] font-bold tracking-widest text-brand-cyan uppercase bg-brand-cyan/5 border border-brand-cyan/20 rounded-full px-4 sm:px-5 py-1.5 sm:py-2 items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-brand-cyan animate-pulse" />
              The Web's Premier Tech Collaboration Network
            </motion.div>

            {/* Headline - REVISED HIERARCHY & SIZES ENHANCED FOR TABLET */}
            <div ref={headlineRef} className="max-w-4xl text-[21px] xs:text-[28px] sm:text-[48px] md:text-[56px] lg:text-[42px] xl:text-[52px] 2xl:text-[72px] font-lexend font-bold leading-[1.1] mb-6 lg:mb-8 tracking-tight">
              <div className="flex flex-wrap justify-center lg:justify-start text-white uppercase whitespace-nowrap overflow-visible">
                {splitText('COLLABORATION . INNOVATE')}
              </div>
              <div className="flex flex-wrap justify-center lg:justify-start text-white uppercase sm:whitespace-nowrap mt-1">
                {splitText('BUILD FUTURE')}
              </div>
              <div className="flex flex-wrap justify-center lg:justify-start text-[#0694f3] text-[12px] xs:text-[14px] sm:text-[18px] md:text-[22px] lg:text-[24px] xl:text-[28px] mt-2 tracking-widest whitespace-nowrap">
                {splitText('FIND THE BEST TECH PARTNER')}
              </div>
            </div>

            {/* MOBILE/TABLET MOCKUP IMAGE - Centered & Cleaned */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4, duration: 1 }}
              className="lg:hidden w-full max-w-[550px] mx-auto mb-10 relative perspective-1000 flex justify-center"
            >
              <div className="relative group p-[1px] rounded-[16px] overflow-hidden bg-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.8)] transition-all duration-700 w-full">
                 <div className="relative bg-[#050505] rounded-[15px] overflow-hidden aspect-[1500/758] border border-white/10">
                    <div className="absolute inset-0 z-10 transform scale-[1.01]">
                       <Image 
                         src="/Screenshot 2026-04-16 031819.png" 
                         alt="NEBULA Core Dashboard" 
                         fill 
                         priority
                         className="object-cover opacity-90 group-hover:opacity-100 transition-opacity duration-700"
                       />
                    </div>
                    <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                 </div>
              </div>
            </motion.div>

            {/* Subhead / Tagline - RESPONSIVE SIZES */}
            <p ref={subheadRef} className="text-white/60 font-lexend text-[14px] sm:text-[16px] xl:text-[20px] max-w-xl mb-8 lg:mb-10 leading-relaxed">
              The all-in-one ecosystem for developers, AI engineers, and designers to find verified partners and ship real-world tech products.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 lg:gap-5 w-full sm:w-auto">
              <Link href="#domains-showcase" className="w-full sm:w-auto">
                <ShinyButton variant="primary" size="xl" className="w-full sm:w-auto font-lexend text-sm sm:text-base px-8 sm:px-10 h-12 sm:h-14 rounded-full shadow-[0_0_30px_rgba(45,212,191,0.2)]">
                  Start Building Now &rarr;
                </ShinyButton>
              </Link>
              <Link href="#how-it-works" className="w-full sm:w-auto">
                <button className="w-full sm:w-auto h-12 sm:h-14 px-6 sm:px-8 rounded-full font-lexend text-sm sm:text-base font-bold text-white/80 hover:text-white border border-white/10 hover:border-white/20 transition-all hover:bg-white/5 whitespace-nowrap">
                  Explore 27 Domains
                </button>
              </Link>
            </div>

            {/* Trusted By Strip - HIDDEN ON LG BELOW */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1, duration: 1 }}
              className="mt-6 w-full hidden lg:block"
            >
              <div className="flex flex-wrap justify-start items-center gap-x-8 opacity-40 grayscale hover:grayscale-0 transition-all duration-700">
                <span className="font-lexend font-bold text-sm xl:text-lg text-white">COLLABORATION .</span>
                <span className="font-lexend font-bold text-sm xl:text-lg text-black">INNOVATION .</span>
                <span className="font-lexend font-bold text-sm xl:text-lg text-white">BUILD THE FUTURE </span>
              </div>
            </motion.div>
          </div>

          {/* RIGHT: Mockup Section - DESKTOP ONLY */}
          <motion.div 
            ref={mockupRef}
            initial={{ opacity: 0, scale: 0.9, y: 100 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block w-full relative perspective-1000 lg:translate-x-12 xl:translate-x-0"
          >
            <div className="relative group p-[1px] rounded-[16px] sm:rounded-[24px] overflow-hidden bg-gradient-to-b from-white/20 to-transparent shadow-[0_20px_60px_rgba(0,0,0,0.8)] lg:shadow-[0_40px_120px_rgba(0,0,0,0.8)] transition-all duration-700 hover:shadow-brand-cyan/20">
               <div className="relative bg-[#050505] rounded-[15px] sm:rounded-[23px] overflow-hidden aspect-[1500/758] border border-white/5 max-h-[240px] sm:max-h-[320px] md:max-h-[380px] lg:max-h-none">
                  {/* Final Dashboard Image */}
                  <div className="absolute inset-0 z-10 transform scale-[1.01]">
                     <Image 
                       src="/Screenshot 2026-04-16 031819.png" 
                       alt="NEBULA Core Dashboard" 
                       fill 
                       priority
                       className="object-cover opacity-90 group-hover:opacity-100 transition-opacity duration-700"
                     />
                  </div>
                  <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-t from-black/40 via-transparent to-white/5" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-brand-cyan/5 blur-3xl rounded-full opacity-40 animate-pulse pointer-events-none" />
               </div>
            </div>
            
            {/* Mockup Under-glow */}
            <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-[70%] h-32 bg-brand-cyan/20 blur-[100px] rounded-full hidden sm:block" />
          </motion.div>
        </div>
      </div>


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
