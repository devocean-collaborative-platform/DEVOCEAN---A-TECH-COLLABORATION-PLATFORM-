'use client'

import React from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'

const problems = [
  {
    title: "Finding people you can trust",
    description: "A developer may find thousands of profiles, but knowing who actually has the skills, experience, and projects to contribute is difficult.",
    image: "/images/problems/finding_talent.png",
    color: "from-blue-500/20 to-cyan-500/20"
  },
  {
    title: "Communication is scattered",
    description: "Developers move between chat apps, GitHub issues, documents, calls and multiple tools just to keep one project moving.",
    image: "/images/problems/fragmented_comm.png",
    color: "from-purple-500/20 to-blue-500/20"
  },
  {
    title: "Finding a team is difficult",
    description: "You may have an idea or want to join a project, but finding developers with complementary skills and similar goals isn't straightforward.",
    image: "/images/problems/client_hiring.png",
    color: "from-blue-600/20 to-indigo-600/20"
  },
  {
    title: "Ideas rarely become projects",
    description: "People have ideas, but without a team, structure and accountability, many never move beyond discussion.",
    image: "/images/problems/team_building.png",
    color: "from-cyan-500/20 to-blue-400/20"
  },
  {
    title: "Collaboration lacks structure",
    description: "A group chat isn't a project workspace. Teams need tasks, milestones, discussions, files, activity and decisions connected to the work.",
    image: "/images/problems/project_mgmt.png",
    color: "from-indigo-500/20 to-purple-500/20"
  },
  {
    title: "Contributors struggle to get started",
    description: "Especially students and early developers may want to contribute but don't know whom to approach, where they fit, or how to become part of a real project.",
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

      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 relative z-10">
        <div className="flex flex-col items-center text-center mb-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold text-xs uppercase tracking-widest mb-6 font-lexend"
          >
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            THE PROBLEM
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-[20px] sm:text-[28px] md:text-[40px] font-lexend font-black text-white leading-[1.1] tracking-tight mb-6"
          >
            Building software is rarely a solo problem.<br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-zinc-500 via-zinc-200 to-zinc-500">Finding the right people is.</span>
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
              className="group relative mx-[2px] bg-gradient-to-br from-white/10 via-white/5 to-black/40 backdrop-blur-[40px] rounded-xl p-6 sm:p-8 overflow-hidden flex flex-col shadow-[inset_0_1px_2px_rgba(255,255,255,0.5),inset_0_-1px_4px_rgba(0,0,0,0.5),0_20px_40px_rgba(0,0,0,0.8)] transition-all duration-500 border border-white/10 border-t-white/30 border-l-white/20"
            >
              {/* 3D Shiny Glare */}
              <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
              
              <div className="relative z-10 flex-1">
                <Image src="/image_copy_27.png" alt="Card Avatar" width={40} height={40} className="rounded-full object-cover mb-4 sm:mb-6 shadow-lg" />
                <h3 className="text-[15px] sm:text-[16px] font-bold text-white mb-2 sm:mb-3 group-hover:text-blue-400 transition-colors" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  {problem.title}
                </h3>
                <p className="text-[12px] sm:text-[13px] text-zinc-400 leading-relaxed" style={{ fontFamily: 'Manrope, sans-serif' }}>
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
