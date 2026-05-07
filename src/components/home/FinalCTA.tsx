import React from 'react'
import Link from 'next/link'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

export function FinalCTA() {
  return (
    <section className="w-full relative py-48 px-6 overflow-hidden bg-[#000000] flex flex-col items-center">
      
      {/* Explosive Background Glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[600px] bg-brand-purple/20 blur-[160px] rounded-full opacity-60 animate-pulse" />
        <div className="absolute bottom-[-10%] left-[10%] w-[600px] h-[600px] bg-brand-cyan/20 blur-[140px] rounded-full opacity-40 mix-blend-screen" />
      </div>

      <div className="max-w-4xl mx-auto z-10 text-center flex flex-col items-center relative">
        
        {/* Particle Accent */}
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 flex items-center justify-center gap-1">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="w-1.5 h-1.5 rounded-full bg-brand-cyan animate-bounce" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </div>

        <h2 className="font-lexend font-bold text-[56px] md:text-[84px] text-white leading-[1] tracking-tighter mb-10">
          Your <span className="bg-gradient-to-r from-white via-white to-brand-purple bg-clip-text text-transparent">Next Vision</span> Starts Now.
        </h2>

        <p className="font-lexend text-[18px] md:text-[22px] text-white/50 leading-relaxed max-w-2xl mx-auto mb-16">
          Join the network that actually ships. Find your co-builder, spin up an encrypted workspace, and build the future today.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-6 mb-24 w-full justify-center">
          <Link href="/settings" className="w-full sm:w-auto">
            <ShinyButton variant="primary" size="xl" className="w-full sm:w-auto justify-center min-w-[320px] h-16 rounded-full text-lg shadow-[0_0_50px_rgba(123,47,255,0.4)]">
              Create Your Free Profile &rarr;
            </ShinyButton>
          </Link>
          <Link href="/profession" className="w-full sm:w-auto">
            <button className="h-16 px-10 rounded-full font-lexend text-lg font-bold text-white/80 hover:text-white border border-white/10 hover:border-white/20 transition-all hover:bg-white/5">
              Browse 27 Domains
            </button>
          </Link>
        </div>

        {/* Feature Grid Trust Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 w-full py-12 border-t border-white/5">
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 flex items-center justify-center mb-2">
              <AnimatedIcon src="https://cdn.lordicon.com/qhwikmru.json" size={40} colors="primary:#00e5ff,secondary:#00e5ff" trigger="loop" delay={1500} />
            </div>
            <span className="font-lexend text-[12px] font-bold text-white/30 uppercase tracking-widest">AES-256 Crypto</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 flex items-center justify-center mb-2">
              <AnimatedIcon src="https://cdn.lordicon.com/hukvuvqy.json" size={40} colors="primary:#8B5CF6,secondary:#8B5CF6" trigger="loop" delay={2000} />
            </div>
            <span className="font-lexend text-[12px] font-bold text-white/30 uppercase tracking-widest">Real-Time Sync</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 flex items-center justify-center mb-2">
              <AnimatedIcon src="https://cdn.lordicon.com/ofwpzftr.json" size={40} colors="primary:#00e5ff,secondary:#00e5ff" trigger="loop" delay={2500} />
            </div>
            <span className="font-lexend text-[12px] font-bold text-white/30 uppercase tracking-widest">Free to Start</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 flex items-center justify-center mb-2">
               <span className="font-lexend font-black text-brand-purple text-3xl">27</span>
            </div>
            <span className="font-lexend text-[12px] font-bold text-white/30 uppercase tracking-widest">Tech Domains</span>
          </div>
        </div>

      </div>
    </section>
  )
}

