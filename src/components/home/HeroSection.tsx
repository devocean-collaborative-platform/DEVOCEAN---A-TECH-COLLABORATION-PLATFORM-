'use client'

import React, { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import Link from 'next/link'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { SmokyBackground } from '@/components/ui/SmokyBackground'
import { createClient } from '@/lib/supabase/client'
import { LaserFlow } from '@/components/ui/LaserFlow'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

// Dynamically import Particles to avoid SSR issues with WebGL
const Particles = dynamic(() => import('@/components/ui/Particles'), { ssr: false })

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

  // Responsive detection
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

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
      {/* Misty Background Elements */}
      <div className="absolute inset-0 z-0 bg-[#020202]">
        
        {/* Hexagon Grid Background (Very Small) */}
        <div 
          className="absolute inset-0 z-[1] opacity-30 pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='69.282032' viewBox='0 0 40 69.282032' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23ffffff' stroke-opacity='0.1' stroke-width='1'%3E%3Cpath d='M0 11.547l20-11.547 20 11.547v23.094l-20 11.547L0 34.641z'/%3E%3Cpath d='M20 46.188l20 11.547v23.094M0 57.735v23.094l20-11.547'/%3E%3C/g%3E%3C/svg%3E")`,
            backgroundSize: '40px 69.282px',
            backgroundPosition: 'center center',
          }}
        />

        {/* White Misty Light Patches (matching the screenshot) */}
        <div className="absolute top-[5%] right-[10%] w-[600px] h-[400px] bg-white/10 blur-[120px] rounded-full opacity-60 animate-pulse-slow" />
        <div className="absolute bottom-[10%] left-[-5%] w-[500px] h-[500px] bg-white/5 blur-[100px] rounded-full opacity-40" />
        <div className="absolute top-[20%] left-[20%] w-[400px] h-[300px] bg-brand-cyan/10 blur-[130px] rounded-full opacity-30" />
        
        {/* NEW: Particle System Integration (MAX VISIBILITY) */}
        <div className="absolute inset-0 z-[5] opacity-100 pointer-events-auto">
          <Particles
            particleColors={["#ffffff", "#00D4FF", "#7B2FFF", "#ffffff", "#00D4FF"]}
            particleCount={500}
            particleSpread={18}
            speed={0.25}
            particleBaseSize={220}
            moveParticlesOnHover
            alphaParticles={true}
            disableRotation={false}
          />
        </div>

        {/* Vertical Light Streaks (mimicking the image) */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-[60%] flex justify-center gap-24 opacity-20">
          <div className="w-[1px] h-full bg-gradient-to-t from-white/40 via-white/5 to-transparent" />
          <div className="w-[1px] h-[80%] bg-gradient-to-t from-white/30 via-white/5 to-transparent mt-20" />
          <div className="w-[1px] h-[90%] bg-gradient-to-t from-white/30 via-white/5 to-transparent mt-10" />
        </div>

        {/* LaserFlow Background - Focused Center Beam (Shifted Downward) */}
        <div className="absolute inset-0 z-[1] pointer-events-none opacity-50">
          <LaserFlow 
            color="#00c8ffff"
            fogIntensity={1.5}
            horizontalSizing={1.0} 
            verticalSizing={2.0}
            wispDensity={1.2}
            horizontalBeamOffset={0} 
            verticalBeamOffset={isMobile ? -0.12 : -0.05}
            flowSpeed={0.5}
          />
        </div>


        {/* Tech Nodes (Decorative) */}
        <div className="absolute inset-0 pointer-events-none opacity-40 hidden md:block">
          {/* Node 1: Top Left */}
          <div className="absolute top-[25%] left-[15%] flex flex-col items-end">
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[10px] text-white/40 uppercase tracking-widest mb-1">Cortex</div>
                <div className="text-[12px] text-white/80 font-mono">20.945</div>
              </div>
              <div className="w-2 h-2 rounded-full bg-brand-cyan shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
            </div>
            <svg className="w-32 h-16 -mr-1 mt-2 rotate-180 opacity-20" viewBox="0 0 100 50">
              <path d="M0 0 L50 0 L100 50" fill="none" stroke="white" strokeWidth="0.5" />
            </svg>
          </div>

          {/* Node 2: Bottom Left */}
          <div className="absolute bottom-[30%] left-[10%] flex flex-col items-start">
             <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center bg-white/5">
                <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_10px_white]" />
              </div>
              <div>
                <div className="text-[10px] text-white/40 uppercase tracking-widest mb-1">Aelf</div>
                <div className="text-[12px] text-white/80 font-mono">19.346</div>
              </div>
            </div>
             <svg className="w-32 h-16 ml-4 mt-2 opacity-20" viewBox="0 0 100 50">
              <path d="M0 0 L50 50 L100 50" fill="none" stroke="white" strokeWidth="0.5" />
            </svg>
          </div>

          {/* Node 3: Top Right */}
          <div className="absolute top-[30%] right-[12%] flex flex-col items-start">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-white/20" />
              <div>
                <div className="text-[10px] text-white/40 uppercase tracking-widest mb-1">Quant</div>
                <div className="text-[12px] text-white/80 font-mono">2.945</div>
              </div>
            </div>
             <svg className="w-32 h-16 -ml-4 mt-2 opacity-20" viewBox="0 0 100 50">
              <path d="M0 0 L50 50 L100 50" fill="none" stroke="white" strokeWidth="0.5" />
            </svg>
          </div>

           {/* Node 4: Bottom Right */}
           <div className="absolute bottom-[35%] right-[15%] flex flex-col items-end">
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[10px] text-white/40 uppercase tracking-widest mb-1">Meeton</div>
                <div className="text-[12px] text-white/80 font-mono">440</div>
              </div>
              <div className="w-6 h-6 rounded-full border border-white/10 flex items-center justify-center bg-white/5">
                 <div className="w-1 h-1 rounded-full bg-white/40" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 w-full relative z-10 flex flex-col items-center pt-2 sm:pt-4 lg:pt-8">
        {/* Domain Badge - Centered */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="flex mb-10 lg:mb-12 font-lexend text-[10px] sm:text-[11px] font-bold tracking-[0.1em] text-white/90 bg-white/5 backdrop-blur-xl border border-white/10 rounded-full px-6 py-2 items-center gap-2.5 order-1 group cursor-pointer hover:bg-white/10 transition-all shadow-[0_0_20px_rgba(255,255,255,0.05)]"
        >
          <AnimatedIcon 
            src="https://cdn.lordicon.com/tqywkdcz.json" 
            size={20} 
            colors="primary:#ffffff,secondary:#00e5ff" 
            trigger="loop" 
          />
          The Premier Tech Collaboration Network
          <span className="ml-1 opacity-40 group-hover:translate-x-1 transition-transform">&rarr;</span>
        </motion.div>

        {/* Headline - Centered & Premium Typography with Vision-style Gradient */}
        <div ref={headlineRef} className="max-w-[95vw] sm:max-w-5xl xl:max-w-7xl text-center flex flex-col items-center mb-8 lg:mb-12 order-2 relative">
           {/* Creative Backdrop Glow for Text */}
           <div className="absolute inset-0 bg-brand-cyan/5 blur-[100px] rounded-full -z-10" />
           
          <div className="mb-4 sm:mb-6 lg:mb-8 font-lexend text-[10px] sm:text-[12px] font-medium tracking-[0.15em] text-white/60">
            Choose your tech partner wisely with <span className="text-brand-cyan font-bold">DEVOCEAN</span>
          </div>
          <h1 className="text-[32px] xs:text-[36px] sm:text-[48px] md:text-[64px] lg:text-[76px] xl:text-[90px] font-lexend font-bold leading-[1.05] tracking-tight text-white mb-4 sm:mb-6 drop-shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
            Collaborate. <br className="hidden sm:block" />
            <span className="bg-gradient-to-r from-[#e0e7ff] via-[#9333ea] to-[#4f46e5] bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(147,51,234,0.3)]">
              Innovate. Build the Future.
            </span>
          </h1>
          <p ref={subheadRef} className="text-white/40 font-lexend text-[14px] sm:text-[16px] xl:text-[18px] max-w-3xl leading-relaxed text-center font-medium mb-6 sm:mb-10">
            DEVOCEAN is the premier ecosystem for <span className="text-white/80">Tech Collaboration</span>. We bridge the gap between visionary clients and elite engineering teams through our integrated <span className="text-white/80">Client Portal</span> and <span className="text-white/80">Developer Reach</span> infrastructure.
          </p>
        </div>

        {/* Product Mockup Image */}
        <motion.div
          ref={mockupRef}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 1 }}
          className="relative w-full max-w-[1400px] -mt-10 xs:-mt-12 sm:mt-2 md:mt-4 lg:mt-16 aspect-video rounded-2xl overflow-hidden border border-white/10 shadow-[0_0_80px_rgba(0,200,255,0.15)] mb-6 sm:mb-8 lg:mb-16 flex items-center justify-center bg-black/40 order-3"
        >
          <Image 
            src="/Screenshot 2026-04-16 031819.png"
            alt="DEVOCEAN Platform Interface"
            fill
            className="object-contain opacity-95 hover:opacity-100 transition-opacity duration-700 p-1 md:p-2"
            priority
          />
          {/* Subtle gradient overlay to merge with laser flow */}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
        </motion.div>

        {/* CTA Buttons - Centered (Pill Style with Glass Effect) */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto mb-10 sm:mb-16 lg:mb-24 order-4">
          <Link href="#domains-showcase" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto h-12 sm:h-14 px-14 sm:px-20 rounded-full font-lexend text-[14px] font-bold text-white bg-gradient-to-b from-[#00D4FF] to-[#0055FF] shadow-[0_0_20px_rgba(0,212,255,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-4px_4px_rgba(0,0,0,0.2)] hover:shadow-[0_0_30px_rgba(0,212,255,0.6),inset_0_2px_4px_rgba(255,255,255,0.6),inset_0_-4px_4px_rgba(0,0,0,0.2)] hover:-translate-y-1 transition-all duration-300 active:scale-95 group relative overflow-hidden">
               <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              Start Building
            </button>
          </Link>
          <Link href="#how-it-works" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto h-12 sm:h-14 px-10 sm:px-12 rounded-full font-lexend text-[14px] font-bold text-white bg-white/5 border border-white/10 hover:bg-white/10 transition-all active:scale-95 flex items-center justify-center gap-2 backdrop-blur-md">
              Explore 27 Domains <span className="opacity-40 rotate-[-45deg]">&rarr;</span>
            </button>
          </Link>
        </div>

        {/* BOTTOM STRIP: Removed as per request */}
      </div>

      {/* Under-glow for Section transition */}

      {/* Under-glow for Section transition */}
      <div className="absolute -bottom-[10%] left-1/2 -translate-x-1/2 w-[80%] h-32 bg-brand-cyan/10 blur-[100px] rounded-full pointer-events-none z-0" />

      {/* Scroll Down Indicator - Bottom Left */}
      <motion.div 
        className="absolute bottom-10 left-10 hidden xl:flex items-center gap-4 pointer-events-none text-white/20 font-lexend text-[11px] uppercase tracking-[0.2em]"
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 1.5 }}
      >
        <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center">
           <motion.div 
            animate={{ y: [0, 4, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-[1px] h-3 bg-white/40"
          />
        </div>
        02/03 . Scroll down
      </motion.div>

      {/* NEW: DeFi Horizons Progress Indicator (Bottom Right) */}
      <div className="absolute bottom-10 right-10 hidden xl:flex flex-col items-end gap-2 pointer-events-none">
        <div className="text-white/40 font-lexend text-[10px] uppercase tracking-widest">DeFi horizons</div>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div 
              key={i} 
              className={`h-1 rounded-full transition-all duration-1000 ${i === 1 ? 'w-8 bg-white' : 'w-4 bg-white/10'}`} 
            />
          ))}
        </div>
      </div>
    </section>
  )
}

