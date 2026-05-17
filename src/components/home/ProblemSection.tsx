'use client'

import React from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'

const problems = [
  {
    title: "Finding Trusted Talent",
    description: "Developers and clients often struggle to identify reliable collaborators because resumes and brief conversations do not accurately reflect real skills, experience, or professionalism.",
    image: "/images/problems/finding_talent.png",
    color: "from-blue-500/20 to-cyan-500/20"
  },
  {
    title: "Fragmented Communication",
    description: "Teams depend on multiple disconnected tools for messaging, meetings, file sharing, and updates, which leads to confusion and loss of important information.",
    image: "/images/problems/fragmented_comm.png",
    color: "from-purple-500/20 to-blue-500/20"
  },
  {
    title: "Difficult Client Hiring",
    description: "Non-technical clients frequently find it challenging to evaluate developer proposals and choose the most suitable candidate for their project.",
    image: "/images/problems/client_hiring.png",
    color: "from-blue-600/20 to-indigo-600/20"
  },
  {
    title: "Unstructured Team Building",
    description: "Creating and managing teams across different cities and countries is difficult without defined roles, accountability, and a secure collaboration environment.",
    image: "/images/problems/team_building.png",
    color: "from-cyan-500/20 to-blue-400/20"
  },
  {
    title: "Weak Project Management",
    description: "Teams need a better way to assign tasks, monitor progress, manage priorities, and meet deadlines within a structured workflow.",
    image: "/images/problems/project_mgmt.png",
    color: "from-indigo-500/20 to-purple-500/20"
  },
  {
    title: "Lost Ideas and Suggestions",
    description: "Innovative ideas and improvement suggestions are often buried in chats and rarely transformed into actionable tasks.",
    image: "/images/problems/lost_ideas.png",
    color: "from-blue-400/20 to-cyan-400/20"
  }
]

export function ProblemSection() {
  return (
    <section className="w-full bg-[#050505] py-32 relative overflow-hidden">
      {/* Light Blue Accent Glows */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-1/4 -left-1/4 w-[600px] h-[600px] bg-blue-900/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 -right-1/4 w-[600px] h-[600px] bg-blue-800/10 blur-[120px] rounded-full" />
      </div>

      <div className="max-w-7xl mx-auto px-8 relative z-10">
        <div className="flex flex-col items-center text-center mb-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs uppercase tracking-widest mb-6 font-lexend"
          >
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            The Problem
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-[24px] sm:text-[32px] md:text-[48px] font-lexend font-black text-white leading-[1.1] tracking-tight mb-6"
          >
            Finding the right team is <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-zinc-500 via-zinc-200 to-zinc-500">broken and disconnected.</span>
          </motion.h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {problems.map((problem, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="group relative bg-gradient-to-br from-white/10 via-white/5 to-black/40 backdrop-blur-[40px] rounded-xl p-8 overflow-hidden flex flex-col shadow-[inset_0_1px_2px_rgba(255,255,255,0.5),inset_0_-1px_4px_rgba(0,0,0,0.5),0_20px_40px_rgba(0,0,0,0.8)] transition-all duration-500 border border-white/10 border-t-white/30 border-l-white/20"
            >
              {/* 3D Shiny Glare */}
              <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
              
              <div className="relative z-10 flex-1">
                <Image src="/image_copy_27.png" alt="Card Avatar" width={48} height={48} className="rounded-full object-cover mb-6 shadow-lg" />
                <h3 className="text-xl font-lexend font-bold text-white mb-3 group-hover:text-blue-400 transition-colors">
                  {problem.title}
                </h3>
                <p className="text-[13px] font-fredoka text-zinc-400 leading-relaxed">
                  {problem.description}
                </p>
              </div>

              {/* Decorative Glow */}
              <div className={`absolute inset-0 bg-gradient-to-br ${problem.color} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
