'use client'

import React, { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils/cn'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

gsap.registerPlugin(ScrollTrigger)

export function HowItWorks() {
  const containerRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)

  useGSAP(() => {
    // Animate the connecting line drawing itself
    if (pathRef.current) {
      const length = pathRef.current.getTotalLength()
      gsap.set(pathRef.current, { strokeDasharray: length, strokeDashoffset: length })
      
      gsap.to(pathRef.current, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 50%',
          end: 'bottom 80%',
          scrub: 1
        }
      })
    }

    // Stagger steps mounting
    gsap.fromTo('.hiw-step',
      { y: 50, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        stagger: 0.3,
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 60%',
          end: 'bottom bottom',
          scrub: 1
        }
      }
    )
  }, { scope: containerRef })

  const steps = [
    {
      num: '01',
      color: 'rgba(123,47,255,0.12)',
      icon: <AnimatedIcon src="https://cdn.lordicon.com/bhfjfgqz.json" size={32} colors="primary:#8B5CF6,secondary:#8B5CF6" />,
      title: 'Create Your Tech Profile',
      desc: 'Set up your developer profile, select your tech stack, and set your status.',
      mockupBg: 'bg-brand-purple/10 border-brand-purple/20'
    },
    {
      num: '02',
      color: 'rgba(0,212,255,0.12)',
      icon: <AnimatedIcon src="https://cdn.lordicon.com/nocovwne.json" size={32} colors="primary:#00e5ff,secondary:#00e5ff" />,
      title: 'Upload Real Projects',
      desc: 'Show actual projects with screenshots and live demos instead of just linking GitHub.',
      mockupBg: 'bg-brand-cyan/10 border-brand-cyan/20'
    },
    {
      num: '03',
      color: 'rgba(59,130,246,0.12)',
      icon: <AnimatedIcon src="https://cdn.lordicon.com/msoeawqm.json" size={32} colors="primary:#3B82F6,secondary:#3B82F6" />,
      title: 'Discover Co-Builders',
      desc: 'Filter by exact tech stack, find verified builders, and send collaboration requests.',
      mockupBg: 'bg-brand-electric-blue/10 border-brand-electric-blue/20'
    },
    {
      num: '04',
      color: 'rgba(34,197,94,0.12)',
      icon: <AnimatedIcon src="https://cdn.lordicon.com/itpkvxhq.json" size={32} colors="primary:#10B981,secondary:#10B981" />,
      title: 'Build Together',
      desc: 'Jump into AES-256 encrypted workspaces, real-time chat, and ship together.',
      mockupBg: 'bg-brand-green/10 border-brand-green/20'
    }
  ]

  return (
    <section ref={containerRef} id="how-it-works" className="w-full bg-[#000000] py-20 md:py-40 px-4 md:px-8 relative z-10 overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-cyan/5 blur-[120px] rounded-full pointer-events-none opacity-50" />

      <div className="max-w-7xl mx-auto relative px-4 sm:px-6">
        
        <div className="text-center mb-16 md:mb-24 px-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="inline-block px-4 py-1.5 rounded-full bg-brand-electric-blue/10 border border-brand-electric-blue/20 text-brand-electric-blue text-[11px] font-bold tracking-[0.2em] uppercase mb-6"
          >
            The Workflow
          </motion.div>
          <h2 className="font-lexend font-bold text-[32px] md:text-[42px] xl:text-[56px] text-white leading-tight max-w-3xl mx-auto">
            How DEVOCEAN <span className="text-brand-electric-blue">powers</span> your team.
          </h2>
        </div>

        {/* SVG Path Connecting Line (Desktop & XL Tablet) */}
        <svg 
          className="absolute top-[280px] left-0 w-full h-[100px] hidden lg:block pointer-events-none z-0 opacity-20" 
          preserveAspectRatio="none" 
          viewBox="0 0 1000 100"
        >
          <path 
            ref={pathRef}
            d="M 50,50 Q 250,0 400,50 T 700,50 T 950,50" 
            fill="none" 
            stroke="url(#gradient-line-premium)" 
            strokeWidth="3" 
          />
          <defs>
            <linearGradient id="gradient-line-premium" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7B2FFF" />
              <stop offset="50%" stopColor="#00D4FF" />
              <stop offset="100%" stopColor="#22C55E" />
            </linearGradient>
          </defs>
        </svg>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-y-16 gap-x-8 md:gap-x-12 relative z-10">
          {steps.map((step, i) => (
            <div key={i} className="hiw-step flex flex-col items-center lg:items-start text-center lg:text-left relative group w-full max-w-md mx-auto lg:max-w-none">

              
              {/* Icon Container with Glow */}
              <div className="relative mb-10">
                <div className="absolute inset-0 bg-white/20 blur-2xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div className="relative w-20 h-20 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-center shadow-2xl z-10 transition-transform duration-500 group-hover:-translate-y-2 group-hover:border-white/20 group-hover:bg-black/60">
                   <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-brand-purple/20 border border-brand-purple/30 flex items-center justify-center font-lexend font-bold text-xs text-white z-20">
                     {step.num}
                   </div>
                   {step.icon}
                </div>
              </div>

              {/* Text Area */}
              <div className="relative z-10 transition-transform duration-500 group-hover:translate-x-1">
                <h3 className="font-lexend font-bold text-[22px] text-white mb-4 group-hover:text-brand-cyan transition-colors">
                  {step.title}
                </h3>
                <p className="font-lexend text-[15px] text-white/50 leading-relaxed mb-8 max-w-[280px] group-hover:text-white/70 transition-colors">
                  {step.desc}
                </p>
              </div>

              {/* Visual Preview */}
              <div className={cn(
                "relative w-full max-w-[260px] h-[140px] rounded-2xl border transition-all duration-700 overflow-hidden lg:mt-auto",
                "bg-gradient-to-br p-px shadow-2xl",
                step.mockupBg.split(' ')[1] // Extract border color for the gradient outer ring
              )}>
                 <div className="w-full h-full bg-black/80 rounded-2xl p-4 overflow-hidden">
                    <div className="flex items-center gap-1.5 mb-4">
                      <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
                      <div className="w-32 h-1 bg-white/5 rounded" />
                    </div>
                    <div className="space-y-3 opacity-30 group-hover:opacity-60 transition-opacity">
                      <div className="h-6 w-full bg-white/5 rounded-lg border border-white/5" />
                      <div className="h-6 w-[80%] bg-white/5 rounded-lg border border-white/5" />
                    </div>
                 </div>
                 {/* Inner Glow */}
                 <div className="absolute top-0 left-0 w-full h-full bg-brand-cyan/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              </div>

            </div>
          ))}
        </div>

      </div>
    </section>
  )

}

