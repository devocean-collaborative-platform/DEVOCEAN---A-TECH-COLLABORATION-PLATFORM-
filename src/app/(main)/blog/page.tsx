import React from 'react'
import { BookOpen, Terminal } from 'lucide-react'

export default function BlogPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="max-w-4xl w-full relative z-10 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8">
          <Terminal className="w-8 h-8 text-brand-purple" />
        </div>

        <h1 className="font-lexend text-5xl font-bold mb-6">Engineering Blog</h1>
        <p className="font-mona text-lg text-white/50 max-w-2xl mb-12">
          Deep dives into the architecture, security protocols, and development journey of the DEVOCEAN platform.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full text-left">
          <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl opacity-50 grayscale transition-all duration-500">
            <div className="w-full h-48 bg-white/5 rounded-2xl mb-6 flex items-center justify-center">
              <BookOpen className="w-10 h-10 text-white/10" />
            </div>
            <h3 className="font-lexend text-xl font-bold mb-2">Building an E2E Encrypted Chat</h3>
            <p className="font-mona text-white/30 text-sm">Coming June 2026</p>
          </div>
          <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl opacity-50 grayscale transition-all duration-500">
            <div className="w-full h-48 bg-white/5 rounded-2xl mb-6 flex items-center justify-center">
              <BookOpen className="w-10 h-10 text-white/10" />
            </div>
            <h3 className="font-lexend text-xl font-bold mb-2">Scaling Supabase for Real-time Ops</h3>
            <p className="font-mona text-white/30 text-sm">Coming July 2026</p>
          </div>
        </div>
      </div>
    </div>
  )
}

