'use client'

import React, { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { ArrowRight, Play } from 'lucide-react'
import LaserFlow from '@/components/ui/LaserFlow'
import { useAuth } from '@clerk/nextjs'
import { useUserStore } from '@/store/useUserStore'
import { useRouter } from 'next/navigation'

interface HeroSectionProps {
  teamsFormed: number;
  projectsCount: number;
  usersCount: number;
  collabsCount: number;
}

const PEOPLE_IMAGES = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150&h=150',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=150&h=150',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150&h=150',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150&h=150',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=150&h=150',
]

function PeopleWave() {
  return (
    <div className="flex -space-x-3 sm:-space-x-4">
      {PEOPLE_IMAGES.map((src, i) => (
        <motion.div
          key={i}
          animate={{ y: [0, -8, 0] }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.2, // Continuous left-to-right wave
          }}
          className="relative z-10 rounded-full border-2 border-[#0B0B10] overflow-hidden"
        >
          <img 
            src={src} 
            alt="Collaborator" 
            className="w-10 h-10 sm:w-12 sm:h-12 object-cover"
          />
        </motion.div>
      ))}
    </div>
  )
}


export function HeroSection({ 
}: HeroSectionProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { isSignedIn } = useAuth()
  const { profile } = useUserStore()
  const router = useRouter()

  return (
    <section ref={containerRef} className="relative min-h-screen w-full flex flex-col items-center justify-center pt-20 pb-20 px-6 bg-[#0B0B10] overflow-hidden">
      {/* Background Laser Glow Effect */}
      {/* Background LaserFlow Effect */}
      <div className="absolute inset-0 z-0 bg-[#0B0B10] pointer-events-none overflow-hidden flex justify-center">
        <div className="w-full max-w-[1400px] h-full relative">
          <div className="absolute inset-0 -translate-y-36 sm:-translate-y-44 md:-translate-y-56 lg:-translate-y-56 xl:-translate-y-44">
            <LaserFlow 
              color="#22d3ee"
              horizontalBeamOffset={0}
              verticalBeamOffset={-0.18}
              verticalSizing={4.5}
              horizontalSizing={0.9}
              wispDensity={1.5}
              fogIntensity={0.6}
              flowSpeed={-0.4}
              wispSpeed={-15.0}
              style={{ opacity: 0.85 }}
            />
          </div>
        </div>
        
        {/* Very small Light Aqua Tech Grid */}
        <div className="absolute inset-0 opacity-60" 
          style={{ 
            backgroundImage: `linear-gradient(rgba(34,211,238,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.5) 1px, transparent 1px)`, 
            backgroundSize: '24px 24px',
            maskImage: 'radial-gradient(ellipse 70% 60% at 50% 30%, #000 20%, transparent 100%)'
          }} 
        />
        
        {/* Bottom Fade to match other sections */}
        <div className="absolute bottom-0 inset-x-0 h-40 bg-gradient-to-t from-[#0B0B10] to-transparent z-10" />
      </div>

      <div className="w-full relative z-10 flex flex-col items-center pt-8 sm:pt-12">
        {/* People Wave — replaces tagline badge */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="order-1 mb-8 sm:mb-10 mx-auto flex items-center justify-center"
        >
          <PeopleWave />
        </motion.div>

        {/* Main Headline */}
        <div className="order-2 text-center mb-8 sm:mb-12 w-full lg:max-w-full flex flex-col items-center">
          <motion.h1
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative text-[28px] xs:text-[32px] sm:text-[60px] md:text-[80px] lg:text-[105px] xl:text-[95px] 2xl:text-[110px] font-lexend font-black leading-[1.1] sm:leading-[0.95] tracking-tight text-white mb-6 sm:mb-8"
          >
            <span className="bg-clip-text text-transparent bg-gradient-to-b from-white to-zinc-500 block">Collaborate</span>
            <span className="bg-clip-text text-transparent bg-gradient-to-b from-white to-zinc-500 block whitespace-nowrap">Innovate Accelerate</span>
          </motion.h1>
          
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-zinc-400 font-fredoka text-[13px] sm:text-[18px] md:text-xl w-full sm:max-w-4xl sm:mx-auto leading-relaxed px-4"
          >
            Build Powerful Engineering Partnerships, Collaborate in Secure Workspaces, and Turn Technical Ideas into Real-World Products at Startup Speed.
          </motion.p>
        </div>

        {/* Platform Preview Card */}
        <div
          className="order-3 md:order-4 relative z-20 w-full max-w-6xl mx-auto rounded-[20px] md:rounded-[40px] overflow-hidden border-[4px] md:border-[12px] border-white/5 shadow-2xl bg-[#0B0B10] scale-[1.02] sm:scale-100 mb-12 sm:mb-20 mt-12 sm:mt-16 md:mt-24 -translate-y-5 lg:translate-y-0"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-900/10 to-transparent pointer-events-none z-0" />
          <div className="relative w-full h-full">
            <img 
              src="/Screenshot 2026-05-17 012801.png"
              alt="DEVOCEAN Platform"
              className="w-full h-auto opacity-90 rounded-[16px] md:rounded-[32px] block"
            />
          </div>
          {/* Glass Overlay on Bottom */}
          <div className="absolute bottom-0 inset-x-0 h-1/4 bg-gradient-to-t from-[#0B0B10] via-[#0B0B10]/20 to-transparent z-10 pointer-events-none" />
        </div>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="order-4 md:order-3 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 mb-12 sm:mb-16 relative z-30 w-full sm:w-auto px-6"
        >
          {isSignedIn ? (
            <button 
              onClick={() => {
                if (profile?.user_role === 'client') {
                  router.push('/client-portal')
                } else {
                  document.getElementById('domains-showcase')?.scrollIntoView({ behavior: 'smooth' })
                }
              }}
              className="w-full md:min-w-[400px] h-12 md:h-14 px-12 rounded-full bg-gradient-to-b from-purple-500 to-purple-800 text-white font-lexend font-bold text-[15px] md:text-base flex items-center justify-center gap-3 hover:brightness-110 transition-all shadow-[0_0_20px_rgba(168,85,247,0.4),inset_0_1px_1px_rgba(255,255,255,0.3),0_4px_0_rgb(88,28,135)] active:translate-y-[2px] active:shadow-none"
            >
              {profile?.user_role === 'client' ? 'Hire Developer' : 'Build Your Team'}
              <ArrowRight className="w-5 h-5 text-white" />
            </button>
          ) : (
            <Link href="/sign-in" className="w-full sm:w-auto">
              <button className="w-full md:min-w-[400px] h-12 md:h-14 px-12 rounded-full bg-gradient-to-b from-purple-500 to-purple-800 text-white font-lexend font-bold text-[15px] md:text-base flex items-center justify-center gap-3 hover:brightness-110 transition-all shadow-[0_0_20px_rgba(168,85,247,0.4),inset_0_1px_1px_rgba(255,255,255,0.3),0_4px_0_rgb(88,28,135)] active:translate-y-[2px] active:shadow-none">
                Get Started
                <ArrowRight className="w-5 h-5 text-white" />
              </button>
            </Link>
          )}
        </motion.div>
      </div>
    </section>
  )
}
