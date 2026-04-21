'use client'

import React from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { Zap, Target, Users, ShieldCheck, Diamond, Rocket } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

const PILLARS = [
  {
    title: 'Synergistic Flow',
    desc: 'Harmonious alignment of technical precision and creative exploration.',
    icon: Zap,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/20'
  },
  {
    title: 'Radical Openness',
    desc: 'Total transparency in logic, architecture, and peer-to-peer feedback.',
    icon: Target,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/20'
  },
  {
    title: 'Agile Resilience',
    desc: 'Thriving in high-velocity environments where change is the only constant.',
    icon: Rocket,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20'
  }
]

export default function CollaborationVision() {
  return (
    <section className="relative mb-12 overflow-hidden">
      {/* ── Background Glows ── */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-purple/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-brand-cyan/5 blur-[100px] rounded-full pointer-events-none" />

      <div className="flex flex-col gap-6">
        {/* ── Heading Area ── */}
        <div className="flex items-center gap-4 mb-2">
          <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-xl">
             <Diamond className="w-6 h-6 text-brand-purple fill-brand-purple/20" />
          </div>
          <div>
            <h2 className="text-[14px] font-lexend font-black text-white tracking-[0.3em] uppercase opacity-40">Collaboration</h2>
            <h3 className="text-2xl font-lexend font-extrabold text-white tracking-tight">Visionary Ethos</h3>
          </div>
        </div>

        {/* ── Main Vision Card ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left: Philosophy Board */}
          <div className="lg:col-span-7 shiny-3d-card p-0 overflow-hidden relative group h-[400px]">
            <Image 
              src="https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=2070&auto=format&fit=crop" 
              alt="Collaboration Vision" 
              fill 
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 70vw, 800px"
              className="object-cover transition-transform duration-1000 group-hover:scale-110 opacity-60" 
            />
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/80 to-transparent z-10" />
            
            <div className="absolute inset-0 p-8 md:p-10 flex flex-col justify-end z-20">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px w-12 bg-brand-purple" />
                <span className="text-brand-purple font-black text-[10px] tracking-[0.4em] uppercase">Core Philosophy</span>
              </div>
              <h4 className="text-[20px] md:text-3xl font-lexend font-black text-white leading-tight mb-4">
                Architecting <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-purple to-brand-cyan">Collective Intelligence</span>
              </h4>
              <p className="text-gray-300/80 text-[14px] md:text-[15px] leading-[1.7] md:leading-relaxed font-medium max-w-xl">
                Driven by the conviction that interdisciplinary synergy outperforms solitary genius. This methodology thrives on high-velocity collaboration, leveraging radical transparency to turn ambitious architectural visions into market-ready realities.
              </p>
            </div>

            {/* Glossy Overlay */}
            <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
          </div>

          {/* Right: Pillars Stack */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {PILLARS.map((pillar, idx) => (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                className={cn(
                  "flex-1 p-6 rounded-3xl border border-white/5 bg-white/[0.02] backdrop-blur-md relative overflow-hidden group/pillar hover:bg-white/[0.04] transition-all duration-300",
                  "shadow-[0_4px_20px_rgba(0,0,0,0.2)]"
                )}
              >
                {/* Pillar Accent */}
                <div className={cn("absolute top-0 right-0 w-32 h-32 blur-[40px] opacity-10 rounded-full", pillar.bg)} />
                
                <div className="flex gap-4 relative z-10">
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0 transition-transform group-hover/pillar:scale-110", pillar.bg, pillar.border)}>
                    <pillar.icon className={cn("w-6 h-6", pillar.color)} />
                  </div>
                  <div>
                    <h5 className="text-[15px] font-lexend font-black text-white mb-1 uppercase tracking-wider">{pillar.title}</h5>
                    <p className="text-gray-400 text-[13px] leading-relaxed font-medium">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

        </div>
      </div>
    </section>
  )
}
