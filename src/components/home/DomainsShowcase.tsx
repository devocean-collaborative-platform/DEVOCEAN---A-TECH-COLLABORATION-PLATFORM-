'use client'

import React, { useRef } from 'react'
import { motion } from 'framer-motion'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import { DOMAINS } from '@/constants/domains'
import { ShinyCard } from '@/components/ui/ShinyCard'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

gsap.registerPlugin(ScrollTrigger)

export function DomainsShowcase() {
  const containerRef = useRef<HTMLElement>(null)
  const [projectCounts, setProjectCounts] = useState<Record<string, number>>({})

  useEffect(() => {
    const supabase = createClient()

    const fetchCounts = async () => {
      const { data, error } = await (supabase as any)
        .from('projects')
        .select('tech_domain')
      
      if (!error && data) {
        const counts: Record<string, number> = {}
        ;(data as any[]).forEach((p: any) => {
          counts[p.tech_domain] = (counts[p.tech_domain] || 0) + 1
        })
        setProjectCounts(counts)
      }
    }

    fetchCounts()

    // Realtime subscription for live updates
    const channel = supabase
      .channel('projects-count-channel')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'projects' 
      }, () => {
        fetchCounts()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  useGSAP(() => {
    gsap.fromTo('.domain-card', 
      { scale: 0.9, opacity: 0 },
      {
        scale: 1,
        opacity: 1,
        stagger: 0.05,
        duration: 0.5,
        ease: 'back.out(1.2)',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 70%',
          once: true
        }
      }
    )
  }, { scope: containerRef })

  return (
    <section 
      id="domains-showcase" 
      ref={containerRef} 
      className="w-full bg-[#000000] py-32 px-6 relative z-10 overflow-hidden border-t border-white/[0.05]"
    >
      {/* Intense Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[600px] bg-brand-cyan/5 blur-[150px] rounded-full pointer-events-none opacity-30" />

      <div className="max-w-[1400px] mx-auto flex flex-col items-center">
        
        <div className="text-center mb-16 md:mb-24 px-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="inline-block px-4 py-1.5 rounded-full bg-brand-cyan/10 border border-brand-cyan/20 text-brand-cyan text-[11px] font-bold tracking-[0.2em] uppercase mb-6"
          >
            Network Coverage
          </motion.div>
          <h2 className="font-lexend font-bold text-[32px] md:text-[42px] xl:text-[56px] text-white leading-tight max-w-3xl mx-auto">
            <span className="text-brand-cyan">27 Tech Domains</span> for the next generation.
          </h2>
          <p className="mt-6 text-white/50 font-lexend text-[15px] sm:text-lg max-w-2xl mx-auto">
            From Silicon Valley to Singapore, we've mapped every high-stakes tech niche to help you find your elite co-build partners.
          </p>
        </div>

        {/* Improved Grid */}
        <div className="w-full grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-8">

          {DOMAINS.map((domain) => {
            const sampleSubdomains = domain.subdomains.slice(0, 3)
            
            return (
              <Link key={domain.id} href={`/profession/${domain.id}`}>
                <div 
                  className="domain-card group relative h-full p-4 sm:p-8 min-h-[180px] sm:min-h-[260px] flex flex-col cursor-pointer bg-[#030303] border border-white/10 hover:border-brand-cyan/30 rounded-none transition-all duration-500 hover:-translate-y-2 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
                >
                  {/* Glass Shine Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none" />
                  {/* Dynamic Accent Background */}
                  <div 
                    className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-700 pointer-events-none"
                    style={{ backgroundImage: `radial-gradient(circle at top right, ${domain.accentColor}, transparent 70%)` }}
                  />

                  <div className="flex items-start justify-between mb-4 sm:mb-8">
                    <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-none bg-white/5 border border-white/10 flex items-center justify-center text-xl sm:text-2xl group-hover:scale-110 group-hover:bg-white/10 transition-transform duration-500">
                      {domain.icon}
                    </div>
                    <div 
                      className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full animate-pulse shadow-[0_0_15px_rgba(255,255,255,0.5)]" 
                      style={{ backgroundColor: domain.accentColor, boxShadow: `0 0 20px ${domain.accentColor}` }} 
                    />
                  </div>
                  
                  <div className="mt-2 text-left">
                    <h3 className="font-lexend font-bold text-[14px] sm:text-[16px] text-white mb-1 sm:mb-2 group-hover:text-brand-cyan transition-colors">
                      {domain.name}
                    </h3>
                    <p className="font-lexend text-[9px] sm:text-[11px] text-white/30 group-hover:text-white/50 transition-colors uppercase tracking-widest font-bold">
                      {projectCounts[domain.id] || 0} Project{projectCounts[domain.id] === 1 ? '' : 's'} Uploaded
                    </p>
                  </div>
                  
                  {/* Subdomain tags - HIDDEN ON MOBILE TO SAVE SPACE */}
                  <div className="hidden sm:flex flex-wrap gap-2 mt-8">
                    {sampleSubdomains.map((sub) => (
                      <span key={sub} className="font-lexend text-[9px] font-bold text-white/40 bg-white/5 border border-white/5 px-2.5 py-1 rounded-none group-hover:border-white/10 group-hover:text-brand-cyan transition-all">
                        {sub}
                      </span>
                    ))}
                  </div>


                  {/* Bottom Border Animation Line */}
                  <div className="absolute bottom-0 left-0 w-full h-[3px] scale-x-0 group-hover:scale-x-100 transition-transform duration-700 origin-left" style={{ backgroundColor: domain.accentColor }} />
                </div>
              </Link>
            )
          })}
        </div>

      </div>
    </section>
  )
}

