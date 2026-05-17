'use client'

import React from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Lock, FileText, AppWindow } from 'lucide-react'

export function FinalCTA() {
  return (
    <section className="w-full relative py-32 px-6 overflow-hidden bg-[#050505] flex flex-col items-center">
      <div className="max-w-5xl mx-auto z-20 text-center flex flex-col items-center relative">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="flex gap-1.5 mb-10"
        >
          {/* Top three dots */}
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
        </motion.div>
 
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="font-lexend font-bold text-[32px] sm:text-[40px] md:text-[64px] lg:text-[72px] text-white leading-[1.1] tracking-tight mb-6"
        >
          Your Next <span className="bg-gradient-to-r from-[#9F55FF] to-[#6366f1] bg-clip-text text-transparent">Vision</span> <br />
          Starts Now.
        </motion.h2>
 
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="font-lexend font-normal text-xs sm:text-sm md:text-base text-zinc-400 max-w-2xl sm:mx-auto mb-12 leading-relaxed text-center"
        >
          Join the network that actually ships. Find your co-builder, spin <br className="hidden md:block" /> 
          up an encrypted workspace, and build the future today.
        </motion.p>
 
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center"
        >
          <Link href="/sign-up" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto h-14 px-10 rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] text-white font-lexend font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all active:scale-[0.98] shadow-[0_4px_0_rgb(88,28,135),0_15px_20px_rgba(0,0,0,0.4)] border-t border-white/20 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/10 pointer-events-none" />
              Create Your Free Profile &rarr;
            </button>
          </Link>
          <Link href="/profession" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto h-14 px-10 rounded-full bg-gradient-to-b from-white to-zinc-300 text-black font-lexend font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all active:scale-[0.98] shadow-[0_4px_0_rgb(161,161,170),0_15px_20px_rgba(0,0,0,0.4)] border-t border-white/50">
              Browse 27 Domains
            </button>
          </Link>
        </motion.div>

        {/* Features Strip */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className="mt-20 pt-10 border-t border-white/5 w-full grid grid-cols-2 md:grid-cols-4 gap-12 max-w-4xl"
        >
          <div className="flex flex-col items-center text-center gap-4">
            <Lock className="w-6 h-6 text-cyan-400" />
            <div className="text-zinc-500 font-lexend font-bold text-[10px] uppercase tracking-[0.2em]">AES-256 Crypto</div>
          </div>
          <div className="flex flex-col items-center text-center gap-4">
            <FileText className="w-6 h-6 text-purple-400" />
            <div className="text-zinc-500 font-lexend font-bold text-[10px] uppercase tracking-[0.2em]">Real-Time Sync</div>
          </div>
          <div className="flex flex-col items-center text-center gap-4">
            <AppWindow className="w-6 h-6 text-cyan-400" />
            <div className="text-zinc-500 font-lexend font-bold text-[10px] uppercase tracking-[0.2em]">Free To Start</div>
          </div>
          <div className="flex flex-col items-center text-center gap-4">
            <span className="text-[28px] font-lexend font-black text-[#9F55FF] leading-none">27</span>
            <div className="text-zinc-500 font-lexend font-bold text-[10px] uppercase tracking-[0.2em]">Tech Domains</div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
