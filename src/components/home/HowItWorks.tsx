'use client'

import React, { useRef, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { UserPlus, CloudUpload, Search, Rocket, MessageSquare, Code, Sparkles } from 'lucide-react'

const steps = [
  {
    num: '01',
    title: 'Create Your Tech Profile',
    desc: 'Set up your developer profile, select your tech stack, and set your status.',
    icon: <UserPlus className="w-5 h-5 text-blue-400" />,
    dot: 'bg-blue-400 shadow-[0_0_12px_4px_rgba(59,130,246,0.7)]',
  },
  {
    num: '02',
    title: 'Upload Real Projects',
    desc: 'Show actual projects with screenshots and live demos instead of just linking GitHub.',
    icon: <CloudUpload className="w-5 h-5 text-purple-400" />,
    dot: 'bg-purple-400 shadow-[0_0_12px_4px_rgba(168,85,247,0.7)]',
  },
  {
    num: '03',
    title: 'Discover Co-Builders',
    desc: 'Filter by exact tech stack, find verified builders, and send collaboration requests.',
    icon: <Search className="w-5 h-5 text-cyan-400" />,
    dot: 'bg-cyan-400 shadow-[0_0_12px_4px_rgba(34,211,238,0.7)]',
  },
  {
    num: '04',
    title: 'Build Together',
    desc: 'Jump into AES-256 encrypted workspaces, real-time chat, and ship together.',
    icon: <Rocket className="w-5 h-5 text-emerald-400" />,
    dot: 'bg-emerald-400 shadow-[0_0_12px_4px_rgba(16,185,129,0.7)]',
  },
]

const leftItems = [
  { label: 'Set Tech Stack', dot: 'bg-blue-400', glow: 'shadow-[0_0_6px_rgba(59,130,246,0.6)]' },
  { label: 'Upload Portfolio', dot: 'bg-purple-400', glow: 'shadow-[0_0_6px_rgba(168,85,247,0.6)]' },
  { label: 'Set Availability', dot: 'bg-cyan-400', glow: 'shadow-[0_0_6px_rgba(34,211,238,0.6)]' },
  { label: 'Skill Verification', dot: 'bg-emerald-400', glow: 'shadow-[0_0_6px_rgba(16,185,129,0.6)]' },
]

const rightItems = [
  { 
    label: 'Real-Time Chat', 
    icon: <MessageSquare className="w-4 h-4 text-emerald-400" />,
    code: 'const chat = await workspace.join();',
    sub: 'AES-256 encrypted channel.',
    dot: 'bg-emerald-400', 
    glow: 'shadow-[0_0_6px_rgba(16,185,129,0.6)]' 
  },
  { 
    label: 'Code Collab', 
    icon: <Code className="w-4 h-4 text-cyan-400" />,
    code: 'git push devocean main --sync',
    sub: 'Sync efforts across domains.',
    dot: 'bg-cyan-400', 
    glow: 'shadow-[0_0_6px_rgba(34,211,238,0.6)]' 
  },
]

// SVG wire paths connecting left items → center → right items
function GlowingWires() {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ overflow: 'visible' }}
      viewBox="0 0 1000 340"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="wire-blue" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#10fd0c" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#0ce7e3" stopOpacity="1" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="wire-cyan" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#67e8f9" stopOpacity="1" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.8" />
        </linearGradient>
        <filter id="wire-glow">
          <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="wire-glow-strong">
          <feGaussianBlur stdDeviation="4" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <style>{`
          @keyframes dash-flow {
            from { stroke-dashoffset: 200; }
            to { stroke-dashoffset: 0; }
          }
          .wire-flow { animation: dash-flow 2s linear infinite; }
          .wire-flow-2 { animation: dash-flow 2.4s linear infinite; }
          .wire-flow-3 { animation: dash-flow 1.8s linear infinite; }
          .wire-flow-4 { animation: dash-flow 2.8s linear infinite; }
          .wire-flow-r1 { animation: dash-flow 2.2s linear infinite; }
          .wire-flow-r2 { animation: dash-flow 2.6s linear infinite; }
        `}</style>
      </defs>

      {/* Adjusted X coordinates for pixel perfection: Left dots at x=284, Right dots at x=714 */}
      
      {/* Left items (dots at x=284) to center box (x=390) */}
      <path d="M 284 68 C 340 68, 340 140, 390 140" stroke="url(#wire-blue)" strokeWidth="1.4" fill="none" filter="url(#wire-glow)" opacity="0.6" />
      <path d="M 284 68 C 340 68, 340 140, 390 140" stroke="#10fd0c" strokeWidth="0.8" fill="none" strokeDasharray="8 12" className="wire-flow" opacity="0.8" />

      <path d="M 284 136 C 340 136, 340 155, 390 155" stroke="url(#wire-blue)" strokeWidth="1.4" fill="none" filter="url(#wire-glow)" opacity="0.6" />
      <path d="M 284 136 C 340 136, 340 155, 390 155" stroke="#0ce7e3" strokeWidth="0.8" fill="none" strokeDasharray="8 12" className="wire-flow-2" opacity="0.8" />

      <path d="M 284 204 C 340 204, 340 175, 390 175" stroke="url(#wire-cyan)" strokeWidth="1.4" fill="none" filter="url(#wire-glow)" opacity="0.6" />
      <path d="M 284 204 C 340 204, 340 175, 390 175" stroke="#22d3ee" strokeWidth="0.8" fill="none" strokeDasharray="8 12" className="wire-flow-3" opacity="0.8" />

      <path d="M 284 272 C 340 272, 340 190, 390 190" stroke="url(#wire-cyan)" strokeWidth="1.4" fill="none" filter="url(#wire-glow)" opacity="0.6" />
      <path d="M 284 272 C 340 272, 340 190, 390 190" stroke="#10b981" strokeWidth="0.8" fill="none" strokeDasharray="8 12" className="wire-flow-4" opacity="0.8" />

      {/* Center box (x=610) to Right items (dots at x=714) */}
      <path d="M 610 150 C 660 150, 660 86, 714 86" stroke="url(#wire-cyan)" strokeWidth="1.4" fill="none" filter="url(#wire-glow)" opacity="0.6" />
      <path d="M 610 150 C 660 150, 660 86, 714 86" stroke="#10b981" strokeWidth="0.8" fill="none" strokeDasharray="8 12" className="wire-flow-r1" opacity="0.8" />

      <path d="M 610 180 C 660 180, 660 202, 714 202" stroke="url(#wire-blue)" strokeWidth="1.4" fill="none" filter="url(#wire-glow)" opacity="0.6" />
      <path d="M 610 180 C 660 180, 660 202, 714 202" stroke="#0ce7e3" strokeWidth="0.8" fill="none" strokeDasharray="8 12" className="wire-flow-r2" opacity="0.8" />

      {/* Junction dots on left */}
      {[68, 136, 204, 272].map((y, i) => (
        <g key={i}>
          <circle cx="284" cy={y} r="4" fill={i < 2 ? '#10fd0c' : '#22d3ee'} filter="url(#wire-glow-strong)" opacity="0.9" />
          <circle cx="284" cy={y} r="2" fill="white" opacity="1" />
        </g>
      ))}

      {/* Junction dots on right */}
      {[86, 202].map((y, i) => (
        <g key={i}>
          <circle cx="714" cy={y} r="4" fill={i === 0 ? '#10b981' : '#0ce7e3'} filter="url(#wire-glow-strong)" opacity="0.9" />
          <circle cx="714" cy={y} r="2" fill="white" opacity="1" />
        </g>
      ))}
    </svg>
  )
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="w-full bg-[#050505] py-20 px-6 relative overflow-hidden">
      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: `radial-gradient(rgba(255,255,255,1) 1px, transparent 1px)`, backgroundSize: '36px 36px' }}
      />
      {/* Ambient glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-blue-600/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">

        {/* ── Header ── */}
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-[24px] sm:text-[32px] md:text-[48px] font-lexend font-black text-white mb-4 tracking-tight leading-tight"
          >
            How <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">DEVOCEAN</span> powers your team
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-zinc-500 font-fredoka text-[14px] sm:text-[18px] max-w-2xl mx-auto leading-relaxed"
          >
            A seamless journey from individual developer to a high-performing global team.
          </motion.p>
        </div>

        {/* ── Step Timeline ── */}
        <div className="relative mb-24 w-full overflow-x-auto overflow-y-hidden pb-8 no-scrollbar">
          <div className="absolute top-[26px] left-[12.5%] right-[12.5%] h-[2px] bg-white/10 hidden md:block" />

          <div className="flex md:grid md:grid-cols-4 relative items-stretch gap-6 w-max md:w-full min-w-full px-4 md:px-0 pt-4">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="flex flex-col items-center text-center relative w-[280px] md:w-auto flex-shrink-0"
              >
                {/* Glowing dot */}
                <div className={`w-5 h-5 rounded-full ${step.dot} z-10 mb-5 flex-shrink-0`} />

                {/* Step badge */}
                <div className="bg-white/5 border border-white/10 px-3 py-1 rounded-full text-[10px] font-lexend font-bold text-white/40 uppercase tracking-widest mb-4">
                  Step {step.num}
                </div>

                {/* Card — equal size glassmorphism */}
                <div
                  className="w-full h-full min-h-[220px] flex flex-col items-center border border-white/5 rounded-[12px] p-6 bg-white/[0.02] backdrop-blur-xl transition-all hover:bg-white/[0.05] hover:border-white/10 shadow-xl"
                >
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    {step.icon}
                  </div>
                  <h3 className="text-[15px] font-lexend font-bold text-white mb-3 tracking-tight">{step.title}</h3>
                  <p className="text-[12px] font-fredoka text-zinc-500 leading-relaxed">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* ── Flowchart / Wire Diagram ── */}
        <div className="relative pt-24">
          <div className="relative grid grid-cols-1 lg:grid-cols-3 gap-20 items-center">

            {/* Glowing wire SVG overlay — desktop only */}
            <div className="absolute inset-0 hidden lg:block">
              {/* SVG wire paths connecting left items → center → right items */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{ overflow: 'visible' }}
                viewBox="0 0 1000 340"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="wire-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
                    <stop offset="50%" stopColor="#10fd0c" stopOpacity="1" />
                    <stop offset="100%" stopColor="#34d399" stopOpacity="0.8" />
                  </linearGradient>
                  <filter id="wire-glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <style>{`
                    @keyframes dash-flow {
                      from { stroke-dashoffset: 200; }
                      to { stroke-dashoffset: 0; }
                    }
                    .wire-flow { animation: dash-flow 3s linear infinite; }
                  `}</style>
                </defs>

                {/* Left items (dots at x=310) to center box (x=385) */}
                {[68, 136, 204, 272].map((y, i) => (
                  <g key={`left-${i}`}>
                    <path 
                      d={`M 310 ${y} C 360 ${y}, 340 170, 385 170`} 
                      stroke="url(#wire-gradient)" 
                      strokeWidth="1.2" 
                      fill="none" 
                      filter="url(#wire-glow)" 
                      opacity="0.4" 
                    />
                    <path 
                      d={`M 310 ${y} C 360 ${y}, 340 170, 385 170`} 
                      stroke="#white" 
                      strokeWidth="0.8" 
                      fill="none" 
                      strokeDasharray="4 16" 
                      className="wire-flow" 
                      opacity="0.6" 
                    />
                    <circle cx="310" cy={y} r="3.5" fill="#3b82f6" opacity="0.8" />
                    <circle cx="310" cy={y} r="1.5" fill="white" />
                  </g>
                ))}

                {/* Center box (x=615) to Right items (dots at x=690) */}
                {[86, 202].map((y, i) => (
                  <g key={`right-${i}`}>
                    <path 
                      d={`M 615 170 C 660 170, 640 ${y}, 690 ${y}`} 
                      stroke="url(#wire-gradient)" 
                      strokeWidth="1.2" 
                      fill="none" 
                      filter="url(#wire-glow)" 
                      opacity="0.4" 
                    />
                    <path 
                      d={`M 615 170 C 660 170, 640 ${y}, 690 ${y}`} 
                      stroke="white" 
                      strokeWidth="0.8" 
                      fill="none" 
                      strokeDasharray="4 16" 
                      className="wire-flow" 
                      opacity="0.6" 
                    />
                    <circle cx="690" cy={y} r="3.5" fill="#10fd0c" opacity="0.8" />
                    <circle cx="690" cy={y} r="1.5" fill="white" />
                  </g>
                ))}
              </svg>
            </div>

            {/* Left: Developer Inputs */}
            <div className="space-y-4 relative z-10 pr-10">
              {leftItems.map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -24 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="bg-white/[0.02] border border-white/5 rounded-[8px] px-6 py-4 text-white font-lexend font-medium text-[13px] hover:border-white/10 hover:bg-white/[0.04] transition-all cursor-default flex items-center justify-between group backdrop-blur-sm"
                >
                  <span>{item.label}</span>
                  <div className={`w-3 h-3 rounded-full ${item.dot} ${item.glow} group-hover:scale-125 transition-transform`} />
                </motion.div>
              ))}
            </div>

            {/* Center: Logic — REPLICATED FROM IMAGE COPY 29 */}
            <div className="flex flex-col items-center justify-center py-6 relative z-10">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                className="relative w-full max-w-[300px] aspect-[4/4.3] rounded-[32px] overflow-hidden border-[6px] border-black shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7)] group bg-black"
              >
                {/* Top Half: Pure White & Green Gradient */}
                <div className="absolute inset-x-0 top-0 h-[45%] bg-gradient-to-br from-white via-white to-emerald-200">
                   <div className="absolute top-8 left-8">
                      <p className="text-black/30 font-lexend font-black text-[10px] uppercase tracking-[0.2em] mb-1">Status: Active</p>
                      <h4 className="text-black font-lexend font-black text-[18px] leading-tight">DEVOCEAN<br/>MATCH</h4>
                   </div>
                   <div className="absolute bottom-6 right-8">
                      <img 
                        src="/logo-original.png" 
                        alt="DEVOCEAN Logo" 
                        className="w-10 h-10 object-contain opacity-90 filter drop-shadow-[0_0_8px_rgba(16,185,129,0.3)] animate-pulse" 
                      />
                   </div>
                </div>

                {/* Bottom Half: Dark notched overlay */}
                <div 
                   className="absolute inset-x-0 bottom-0 h-[62%] bg-[#121212] flex flex-col p-8"
                   style={{ 
                     clipPath: 'polygon(0 0, 35% 0, 45% 10%, 100% 10%, 100% 100%, 0 100%)' 
                   }}
                >
                  <div className="mt-6 space-y-4">
                    <div>
                      <p className="text-emerald-400 text-[10px] font-lexend font-bold uppercase tracking-[0.1em] mb-1">Selected Domain</p>
                      <h5 className="text-white font-lexend font-bold text-[14px]">Full Stack Architect</h5>
                    </div>
                    
                    <div className="flex items-center gap-3 pt-2">
                       <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                          <Rocket className="w-4 h-4 text-white/60" />
                       </div>
                       <div>
                          <p className="text-white font-lexend font-bold text-[12px]">Ship 10x Faster</p>
                          <p className="text-zinc-500 text-[10px] font-fredoka">Verified Expert match</p>
                       </div>
                    </div>
                  </div>
                </div>
                
                {/* Internal Glow */}
                <div className="absolute inset-0 pointer-events-none border border-white/5 rounded-[26px]" />
              </motion.div>
            </div>

            {/* Right: Outcomes */}
            <div className="space-y-4 relative z-10 pl-6">
              {rightItems.map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 24 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#13131A] border border-white/5 rounded-[6px] p-4 hover:border-white/10 transition-all group font-mono"
                >
                  <div className="flex items-center gap-3 mb-3 border-b border-white/5 pb-2">
                    {item.icon}
                    <span className="text-zinc-400 font-bold text-[13px]">{item.label}</span>
                    <div className={`ml-auto w-2 h-2 rounded-full ${item.dot} ${item.glow} animate-pulse`} />
                  </div>
                  <div className="space-y-1">
                    <div className="text-[12px] text-blue-400/90 whitespace-nowrap overflow-hidden text-ellipsis">
                      <span className="text-purple-400">const</span> {item.label.toLowerCase().replace(/\s+/g, '_')} = <span className="text-emerald-400">"stable"</span>;
                    </div>
                    <div className="text-[11px] text-zinc-500 font-fredoka">
                      // {item.sub}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

          </div>
        </div>

      </div>
    </section>
  )
}
