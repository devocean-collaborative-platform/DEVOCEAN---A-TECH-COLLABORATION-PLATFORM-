import React from 'react'
import { Briefcase, Zap } from 'lucide-react'

export default function CareersPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-brand-cyan/10 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="max-w-4xl w-full relative z-10 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8">
          <Briefcase className="w-8 h-8 text-brand-cyan" />
        </div>

        <h1 className="font-lexend text-5xl md:text-6xl font-bold tracking-tight mb-6 bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">
          Join the DEVOCEAN Core
        </h1>
        
        <p className="font-mona text-lg text-white/50 max-w-2xl mb-12">
          We're looking for visionary engineers, designers, and contributors to help build the future of decentralized collaboration.
        </p>

        <div className="p-12 rounded-[32px] bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl w-full">
          <Zap className="w-12 h-12 text-[#FFD700] mb-6 mx-auto animate-pulse" />
          <h2 className="font-lexend text-2xl font-bold mb-4 text-white">Open Roles Coming Soon</h2>
          <p className="font-mona text-white/40 text-sm max-w-md mx-auto leading-relaxed mb-8">
            We are currently in a stealth growth phase. Sign up for our newsletter to be notified when we open our official hiring pipeline.
          </p>
          <div className="flex justify-center gap-4">
            <div className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-white/60 font-mona text-sm">
              Engineering
            </div>
            <div className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-white/60 font-mona text-sm">
              Product Design
            </div>
            <div className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-white/60 font-mona text-sm">
              Growth
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

