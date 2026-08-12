'use client'

import React from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'
import { Shield, Lock, Briefcase, Users, Kanban, Lightbulb, CheckCircle2, Search, MessageSquare, Plus } from 'lucide-react'

const solutions = [
  {
    title: "Verified Professional Profiles",
    description: "DEVOCEAN provides detailed profiles with projects, GitHub activity, peer reviews, and ratings to help users evaluate credibility and expertise.",
    icon: <Shield className="w-8 h-8" />,
    color: "from-green-500/20 to-emerald-500/20",
    visual: (
      <div className="relative w-full h-full flex items-center justify-center">
        <motion.div 
          animate={{ scale: [1, 1.05, 1], rotate: [0, 5, 0] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="w-40 h-56 bg-zinc-800 rounded-2xl border border-white/10 p-4 relative overflow-hidden"
        >
          <div className="w-12 h-12 rounded-full bg-zinc-700 mb-4" />
          <div className="space-y-3">
            <div className="w-full h-2 bg-zinc-700 rounded" />
            <div className="w-4/5 h-2 bg-zinc-700 rounded" />
            <div className="w-3/4 h-2 bg-zinc-700 rounded" />
          </div>
          <motion.div 
            animate={{ scale: [0, 1.2, 1] }}
            className="absolute top-4 right-4"
          >
            <CheckCircle2 className="w-8 h-8 text-green-500 fill-green-500/20" />
          </motion.div>
          <div className="absolute bottom-4 left-4 right-4 h-12 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center justify-center">
            <span className="text-[10px] font-black text-green-400 uppercase tracking-widest">VERIFIED EXPERT</span>
          </div>
        </motion.div>
      </div>
    )
  },
  {
    title: "Encrypted All-in-One Workspace",
    description: "Each team receives a secure workspace that includes encrypted chat, video meetings, file sharing, polls, events, and GitHub integration.",
    icon: <Lock className="w-8 h-8" />,
    color: "from-blue-500/20 to-indigo-500/20",
    visual: (
      <div className="relative w-full h-full flex items-center justify-center">
        <motion.div 
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity }}
          className="w-56 h-40 bg-zinc-800 rounded-3xl border border-white/10 p-4 flex gap-3"
        >
          <div className="w-12 h-full bg-zinc-900 rounded-xl flex flex-col items-center py-4 gap-4">
            <div className="w-6 h-6 rounded bg-blue-500/50" />
            <div className="w-6 h-6 rounded bg-zinc-700" />
            <div className="w-6 h-6 rounded bg-zinc-700" />
          </div>
          <div className="flex-1 space-y-3 py-2">
            <div className="w-full h-24 bg-zinc-900 rounded-xl border border-white/5 flex items-center justify-center">
              <MessageSquare className="w-8 h-8 text-blue-400 opacity-50" />
            </div>
            <div className="flex gap-2">
               <div className="w-3 h-3 rounded-full bg-zinc-700" />
               <div className="w-3 h-3 rounded-full bg-zinc-700" />
            </div>
          </div>
        </motion.div>
        <Lock className="absolute w-12 h-12 text-blue-400 blur-sm opacity-50" />
      </div>
    )
  },
  {
    title: "Client Reach Hiring System",
    description: "Clients can post project requirements and budgets, while developers submit structured proposals that are easy to compare and review.",
    icon: <Briefcase className="w-8 h-8" />,
    color: "from-purple-500/20 to-pink-500/20",
    visual: (
      <div className="relative w-full h-full flex items-center justify-center">
        <div className="w-64 h-48 bg-zinc-800 rounded-2xl border border-white/10 p-6 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <div className="w-24 h-4 bg-zinc-700 rounded" />
            <div className="px-3 py-1 bg-purple-500/20 border border-purple-500/30 rounded text-[10px] text-purple-400 font-bold">$5,000</div>
          </div>
          <div className="space-y-2">
             <div className="w-full h-10 bg-zinc-900 rounded-lg border border-white/5 flex items-center px-4 gap-3">
               <div className="w-4 h-4 rounded bg-purple-400/50" />
               <div className="w-20 h-2 bg-zinc-700 rounded" />
             </div>
             <motion.div 
               animate={{ x: [0, 10, 0] }}
               transition={{ duration: 3, repeat: Infinity }}
               className="w-full h-10 bg-purple-500/20 border border-purple-500/40 rounded-lg flex items-center px-4 gap-3 shadow-[0_0_20px_rgba(168,85,247,0.2)]"
             >
               <div className="w-4 h-4 rounded bg-purple-400" />
               <div className="w-32 h-2 bg-purple-300 rounded" />
             </motion.div>
          </div>
        </div>
      </div>
    )
  },
  {
    title: "Secure Team Building",
    description: "DEVOCEAN supports global collaboration with role-based permissions for owners, admins, and members to ensure accountability.",
    icon: <Users className="w-8 h-8" />,
    color: "from-cyan-500/20 to-blue-500/20",
    visual: (
      <div className="relative w-full h-full flex items-center justify-center">
        <div className="relative">
           <motion.div 
             animate={{ rotate: 360 }}
             transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
             className="w-48 h-48 rounded-full border-2 border-dashed border-cyan-500/30" 
           />
           <div className="absolute inset-0 flex items-center justify-center">
              <Users className="w-12 h-12 text-cyan-400" />
           </div>
           {[0, 1, 2].map((i) => (
             <motion.div
               key={i}
               animate={{ 
                 y: [0, i % 2 === 0 ? 10 : -10, 0],
                 opacity: [0.5, 1, 0.5]
               }}
               transition={{ duration: 3, delay: i, repeat: Infinity }}
               className="absolute w-12 h-12 rounded-2xl bg-zinc-800 border border-white/10 flex items-center justify-center shadow-xl"
               style={{ 
                 top: i === 0 ? '-20px' : i === 1 ? '100px' : '100px',
                 left: i === 0 ? '60px' : i === 1 ? '-40px' : '160px'
               }}
             >
               <div className={`w-6 h-1 rounded-full ${i === 0 ? 'bg-cyan-500' : 'bg-zinc-600'}`} />
             </motion.div>
           ))}
        </div>
      </div>
    )
  },
  {
    title: "Integrated Project Management",
    description: "Teams can manage work using Kanban boards, task assignments, priorities, due dates, subtasks, and milestones.",
    icon: <Kanban className="w-8 h-8" />,
    color: "from-indigo-500/20 to-blue-600/20",
    visual: (
      <div className="relative w-full h-full flex items-center justify-center p-8">
        <div className="grid grid-cols-2 gap-4 w-full h-full">
           <div className="bg-zinc-800/50 rounded-2xl border border-white/5 p-3 space-y-2">
             <div className="w-12 h-2 bg-zinc-700 rounded mb-2" />
             <motion.div 
               layoutId="task"
               animate={{ opacity: [1, 0, 1] }}
               transition={{ duration: 4, repeat: Infinity }}
               className="h-12 bg-zinc-700 rounded-lg" 
             />
             <div className="h-12 bg-zinc-700 rounded-lg" />
           </div>
           <div className="bg-zinc-800/50 rounded-2xl border border-white/5 p-3 space-y-2">
             <div className="w-12 h-2 bg-zinc-700 rounded mb-2" />
             <motion.div 
               animate={{ opacity: [0, 1, 0] }}
               transition={{ duration: 4, repeat: Infinity }}
               className="h-12 bg-indigo-500/40 border border-indigo-500/50 rounded-lg flex items-center justify-center"
             >
               <CheckCircle2 className="w-4 h-4 text-indigo-400" />
             </motion.div>
           </div>
        </div>
      </div>
    )
  },
  {
    title: "Suggestion Dashboard",
    description: "Members can submit ideas, vote, discuss, and convert approved suggestions directly into tasks for execution.",
    icon: <Lightbulb className="w-8 h-8" />,
    color: "from-yellow-500/20 to-orange-500/20",
    visual: (
      <div className="relative w-full h-full flex items-center justify-center">
        <motion.div 
           animate={{ scale: [1, 1.1, 1] }}
           transition={{ duration: 3, repeat: Infinity }}
           className="w-40 h-40 rounded-[2.5rem] bg-zinc-800 border border-white/10 flex flex-col items-center justify-center gap-4 relative shadow-[0_0_50px_rgba(234,179,8,0.1)]"
        >
           <Lightbulb className="w-12 h-12 text-yellow-400" />
           <div className="flex gap-1">
             <div className="w-4 h-4 rounded-full bg-zinc-700 flex items-center justify-center text-[8px] text-white">▲</div>
             <div className="w-8 h-4 rounded bg-zinc-700 flex items-center justify-center text-[8px] text-white font-bold">42</div>
           </div>
           <motion.div 
             animate={{ y: [0, -40], opacity: [0, 1, 0] }}
             transition={{ duration: 2, repeat: Infinity }}
             className="absolute top-0 right-0 w-8 h-8 bg-white/10 rounded-full flex items-center justify-center"
           >
             <Plus className="w-4 h-4 text-yellow-400" />
           </motion.div>
        </motion.div>
      </div>
    )
  }
]

export function SolutionSection() {
  return (
    <section className="w-full bg-[#050505] py-32 relative overflow-hidden">
      {/* Light Blue Accent Glows */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] bg-blue-900/10 blur-[150px] rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 relative z-10">
        <div className="flex flex-col items-center text-center mb-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs uppercase tracking-widest mb-6 font-lexend"
          >
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            The Solution
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-[24px] sm:text-[32px] md:text-[48px] font-lexend font-black text-white leading-[1.1] tracking-tight mb-6"
          >
            Everything you need <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-blue-600">to build the future.</span>
          </motion.h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {solutions.map((solution, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group relative mx-[2px] bg-gradient-to-br from-white/10 via-white/5 to-black/40 backdrop-blur-[40px] rounded-xl p-6 sm:p-8 overflow-hidden flex flex-col shadow-[inset_0_1px_2px_rgba(255,255,255,0.5),inset_0_-1px_4px_rgba(0,0,0,0.5),0_20px_40px_rgba(0,0,0,0.8)] transition-all duration-500 border border-white/10 border-t-white/30 border-l-white/20"
            >
              {/* 3D Shiny Glare */}
              <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
              
              <div className="relative z-10 flex-1">
                <Image src="/image_copy_27.png" alt="Card Avatar" width={40} height={40} className="rounded-full object-cover mb-4 sm:mb-6 shadow-lg" />
                <h3 className="text-[15px] sm:text-[16px] font-bold text-white mb-2 sm:mb-3 group-hover:text-blue-400 transition-colors" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  {solution.title}
                </h3>
                <p className="text-[12px] sm:text-[13px] text-zinc-400 leading-relaxed" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  {solution.description}
                </p>
              </div>

              {/* Decorative Glow */}
              <div className={`absolute inset-0 bg-gradient-to-br ${solution.color} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
