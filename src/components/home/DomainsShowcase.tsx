'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { DOMAINS } from '@/constants/domains'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { ArrowUpRight } from 'lucide-react'

export function DomainsShowcase() {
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
  }, [])

  return (
    <section id="domains-showcase" className="w-full bg-[#f8fafc] py-32 px-6 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" 
        style={{ backgroundImage: `radial-gradient(#2563eb 0.5px, transparent 0.5px)`, backgroundSize: '24px 24px' }} 
      />

      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col items-center justify-center mb-20 gap-4 text-center">
          <div className="max-w-2xl text-center flex flex-col items-center">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-blue-600 font-lexend font-bold text-xs sm:text-sm uppercase tracking-[0.3em] mb-4"
            >
              Network Coverage
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-[24px] sm:text-[32px] md:text-[48px] font-lexend font-black text-black leading-[1.1] tracking-tight"
            >
              Elite Tech Domains <br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">to collaborate.</span>
            </motion.h2>
          </div>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-zinc-500 font-fredoka text-base sm:text-lg max-w-sm text-center"
          >
            From Web3 to AI Agents, we've mapped the entire tech ecosystem.
          </motion.p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {DOMAINS.map((domain, i) => (
            <motion.div
              key={domain.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: (i % 8) * 0.05 }}
            >
              <Link href={`/profession/${domain.id}`} className="block h-full">
                <div className="relative h-full bg-black border border-white/10 rounded-sm p-4 md:p-6 overflow-hidden">
                  <div className="relative z-10 flex flex-col h-full">
                    <div className="flex items-start justify-between mb-8">
                      <div className="w-10 h-10 md:w-14 md:h-14 rounded-md md:rounded-lg bg-zinc-900 flex items-center justify-center text-xl md:text-2xl text-white shadow-sm border border-white/5">
                        {domain.icon}
                      </div>
                      <ArrowUpRight className="w-4 h-4 md:w-5 md:h-5 text-zinc-500" />
                    </div>

                    <h3 className="text-sm md:text-lg font-lexend font-normal text-white mb-2">
                      {domain.name}
                    </h3>
                    
                    <div className="flex items-center gap-2 mb-4">
                      <div className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                      <span className="text-[9px] md:text-[11px] font-lexend font-normal text-zinc-400 uppercase tracking-widest">
                        {projectCounts[domain.id] || 0} Built
                      </span>
                    </div>

                    <div className="mt-auto flex flex-wrap gap-1.5 md:gap-2">
                      {domain.subdomains.slice(0, 2).map((sub) => (
                        <span key={sub} className="text-[8px] md:text-[10px] font-lexend font-normal text-zinc-400 bg-zinc-900 border border-white/5 px-2 py-1 md:px-3 md:py-1.5 rounded-sm">
                          {sub}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
