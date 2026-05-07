'use client'

import React, { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import { motion } from 'framer-motion'
import { ShinyCard } from '@/components/ui/ShinyCard'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

gsap.registerPlugin(ScrollTrigger)

export function SolutionSection() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(() => {
    // Heading entrance
    gsap.fromTo('.solution-heading',
      { x: -60, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 75%',
          once: true
        }
      }
    )

    // Stagger cards
    gsap.fromTo('.solution-card',
      { y: 40, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        stagger: 0.1,
        duration: 0.8,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 60%',
          once: true
        }
      }
    )
  }, { scope: sectionRef })

  const solutions = [
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/ofdfurwu.json" size={28} colors="primary:#3B82F6,secondary:#3B82F6" />,
      title: "Real Projects, Not Resumes",
      desc: "Showcase the actual applications you've built. Let your code, designs, and deployments speak for your skill."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/vhyenaxr.json" size={28} colors="primary:#8B5CF6,secondary:#8B5CF6" />,
      title: "Filter by Exact Tech Stack",
      desc: "Looking for a Python backend engineer? Filter specifically by domains and tech tokens to find the perfect match."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/uukerhlv.json" size={28} colors="primary:#00e5ff,secondary:#00e5ff" />,
      title: "Realtime Collaboration Requests",
      desc: "Send standardized collaboration proposals with compensation splits, equity promises, and timeline expectations."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/qhwikmru.json" size={28} colors="primary:#8B5CF6,secondary:#8B5CF6" />,
      title: "AES-256 Encrypted Team Workspace",
      desc: "Military-grade End-to-End Encryption for all your team chat. We literally cannot read your intellectual property."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/tyounuzx.json" size={28} colors="primary:#0EA5E9,secondary:#0EA5E9" />,
      title: "Multi-Team Support",
      desc: "Actively co-build in parallel across 5 different projects with entirely different distinct teams."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/yxyampgu.json" size={28} colors="primary:#10B981,secondary:#10B981" />,
      title: "Public Collaboration Reputation",
      desc: "Earn verification badges and peer reviews after a successful project to prove you're reliable to work with."
    }
  ]

  return (
    <section ref={sectionRef} className="w-full bg-[#000000] py-32 px-8 relative z-10 overflow-hidden">
      {/* Structural Background Glow */}
      <div className="absolute bottom-0 left-[-10%] w-[500px] h-[500px] bg-brand-purple/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto">
        
        <div className="solution-heading text-center mb-16 md:mb-24">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="inline-block px-4 py-1.5 rounded-full bg-brand-cyan/10 border border-brand-cyan/20 text-brand-cyan text-[11px] font-bold tracking-[0.2em] uppercase mb-6"
          >
            The DEVOCEAN Ecosystem
          </motion.div>
          <h2 className="font-lexend font-bold text-[32px] md:text-[42px] xl:text-[56px] text-white leading-tight max-w-3xl mx-auto">
            Everything you need to <span className="text-brand-purple">ship faster</span>.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8">

          {solutions.map((sol, i) => (
            <div key={i} className="solution-card group relative p-10 flex flex-col gap-6 bg-[#030303] rounded-[24px] border border-white/5 transition-all duration-500 overflow-hidden shadow-2xl">
              {/* Modern 3D "Lit" Border Effect */}
              <div className="absolute inset-0 border-t border-r border-white/10 rounded-[24px] pointer-events-none" />
              
              {/* Corner Glow Overlay (Huly Style) */}
              <div className="absolute -top-24 -right-24 w-64 h-64 bg-brand-purple/20 blur-[80px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              
              {/* Dot Grid Pattern Overlay */}
              <div 
                className="absolute inset-0 opacity-[0.03] group-hover:opacity-[0.07] transition-opacity duration-700 pointer-events-none"
                style={{ 
                  backgroundImage: `radial-gradient(circle, white 1px, transparent 1px)`,
                  backgroundSize: '24px 24px'
                }}
              />

              {/* Card Numbering */}
              <div className="absolute top-6 right-8 font-lexend font-bold text-sm text-white/5 group-hover:text-white/20 transition-colors z-10">
                {String(i + 1).padStart(2, '0')}
              </div>

              <div className="relative z-10 w-16 h-16 rounded-2xl bg-gradient-to-br from-white/5 to-transparent border border-white/10 flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-white/10 transition-all duration-500">
                {sol.icon}
              </div>
              
              <div className="relative z-10">
                <h3 className="font-lexend font-bold text-[20px] text-white mb-3 group-hover:text-brand-purple transition-colors">
                  {sol.title}
                </h3>
                <p className="font-lexend text-[15px] text-white/50 leading-relaxed group-hover:text-white/70 transition-colors">
                  {sol.desc}
                </p>
              </div>

              {/* Subtle Linear Accent at Bottom */}
              <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-brand-purple/30 to-transparent scale-x-0 group-hover:scale-x-100 transition-transform duration-1000 origin-center" />
            </div>
          ))}
        </div>

      </div>
    </section>
  )
}

