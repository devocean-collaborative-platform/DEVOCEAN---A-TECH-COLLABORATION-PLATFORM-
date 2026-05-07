import React from 'react'
import { motion } from 'framer-motion'
import { Info, Sparkles } from 'lucide-react'

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      {/* Background Glows */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-brand-purple/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-brand-cyan/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-4xl w-full relative z-10 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 shadow-2xl">
          <Info className="w-8 h-8 text-brand-purple" />
        </div>

        <h1 className="font-lexend text-5xl md:text-6xl font-bold tracking-tight mb-6 bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">
          About DEVOCEAN
        </h1>
        
        <p className="font-mona text-lg text-white/50 max-w-2xl mb-12 leading-relaxed">
          The premier ecosystem designed specifically for tech builders, founders, and engineers to discover, collaborate, and launch meaningful projects in an encrypted, high-performance environment.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full text-left">
          <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl group hover:border-white/20 transition-all duration-500">
            <h3 className="font-lexend text-xl font-bold mb-3 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-cyan" /> Our Mission
            </h3>
            <p className="font-mona text-white/40 text-sm leading-relaxed">
              We aim to bridge the gap between talented individuals and revolutionary projects by providing the tools and network necessary for asynchronous, high-trust collaboration.
            </p>
          </div>
          <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl group hover:border-white/20 transition-all duration-500">
            <h3 className="font-lexend text-xl font-bold mb-3 flex items-center gap-2 text-white">
               The Vision
            </h3>
            <p className="font-mona text-white/40 text-sm leading-relaxed">
              A future where building together is as easy as pushing code. DEVOCEAN is the hub where the next generation of digital infrastructure is born.
            </p>
          </div>
        </div>

        <div className="mt-20 flex flex-col items-center">
          <div className="px-4 py-2 rounded-full border border-white/10 bg-white/5 text-[10px] font-bold tracking-[0.2em] text-white/30 uppercase mb-4">
            Under Development
          </div>
          <p className="font-mona text-xs text-white/20">
            Full about page experience is being built. Check back soon for the complete roadmap.
          </p>
        </div>
      </div>
    </div>
  )
}

