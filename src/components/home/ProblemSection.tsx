'use client'

import React, { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import { motion } from 'framer-motion'
import { ShinyCard } from '@/components/ui/ShinyCard'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

gsap.registerPlugin(ScrollTrigger)

export function ProblemSection() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(() => {
    // Heading entrance
    gsap.fromTo('.problem-heading',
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
    gsap.fromTo('.problem-card',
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

  const problems = [
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/fqrjldna.json" size={28} colors="primary:#00e5ff,secondary:#00e5ff" />,
      title: "LinkedIn shows resumes, not real work.",
      desc: "It's impossible to tell how good an engineer or designer actually is just by scrolling their corporate timeline."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/zpxybbhl.json" size={28} colors="primary:#8B5CF6,secondary:#8B5CF6" />,
      title: "GitHub is a maze, not a portfolio.",
      desc: "Great code gets buried. Finding collaborators for a specific tech stack requires endlessly crawling repositories."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/hpivxauj.json" size={28} colors="primary:#3B82F6,secondary:#3B82F6" />,
      title: "Discord servers are too noisy.",
      desc: "LFG (Looking For Group) channels are flooded with spam. Quality tech professionals are drowned out."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/msoeawqm.json" size={28} colors="primary:#10B981,secondary:#10B981" />,
      title: "No tech stack filtering exists.",
      desc: "Finding exactly a 'React Native frontend engineer who knows tRPC' is practically impossible on traditional platforms."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/khheayfj.json" size={28} colors="primary:#F59E0B,secondary:#F59E0B" />,
      title: "No private team space.",
      desc: "Finding someone is only step one. Managing the actual project chat and deliverables requires 5 different scattered tools."
    },
    {
      icon: <AnimatedIcon src="https://cdn.lordicon.com/tdrtiskw.json" size={28} colors="primary:#EF4444,secondary:#EF4444" />,
      title: "Solo building is slow and lonely.",
      desc: "Projects die in local development. Brilliant backends lack frontends. Beautiful designs lack implementations."
    }
  ]

  return (
    <section ref={sectionRef} className="w-full bg-[#000000] py-32 px-8 relative z-10 overflow-hidden">
      {/* Structural Background Glow */}
      <div className="absolute top-0 right-[-10%] w-[500px] h-[500px] bg-brand-cyan/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto">
        
        <div className="problem-heading text-center mb-16 md:mb-24">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="inline-block px-4 py-1.5 rounded-full bg-brand-purple/10 border border-brand-purple/20 text-brand-purple text-[11px] font-bold tracking-[0.2em] uppercase mb-6"
          >
            The Marketplace Problem
          </motion.div>
          <h2 className="font-lexend font-bold text-[32px] md:text-[42px] xl:text-[56px] text-white leading-tight max-w-3xl mx-auto">
            Great ideas are worthless without the <span className="text-brand-cyan">right team</span>.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8">

          {problems.map((prob, i) => (
            <div key={i} className="problem-card group relative p-10 flex flex-col gap-6 bg-[#030303] rounded-[24px] border border-white/5 transition-all duration-500 overflow-hidden shadow-2xl">
              {/* Modern 3D "Lit" Border Effect */}
              <div className="absolute inset-0 border-t border-r border-white/10 rounded-[24px] pointer-events-none" />
              
              {/* Corner Glow Overlay (Huly Style) */}
              <div className="absolute -top-24 -right-24 w-64 h-64 bg-brand-cyan/20 blur-[80px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              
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
                {prob.icon}
              </div>
              
              <div className="relative z-10">
                <h3 className="font-lexend font-bold text-[20px] text-white mb-3 group-hover:text-brand-cyan transition-colors">
                  {prob.title}
                </h3>
                <p className="font-lexend text-[15px] text-white/50 leading-relaxed group-hover:text-white/70 transition-colors">
                  {prob.desc}
                </p>
              </div>

              {/* Subtle Linear Accent at Bottom */}
              <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-brand-cyan/30 to-transparent scale-x-0 group-hover:scale-x-100 transition-transform duration-1000 origin-center" />
            </div>
          ))}
        </div>

      </div>
    </section>
  )
}

