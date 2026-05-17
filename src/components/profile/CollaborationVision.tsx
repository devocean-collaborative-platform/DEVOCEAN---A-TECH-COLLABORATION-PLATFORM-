'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Image from 'next/image'
import { motion, useMotionValue, useTransform, useSpring } from 'framer-motion'
import { BarChart3, Users, Zap, TrendingUp, Target, Activity, Sparkles, Star, Shield } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

// Custom Tilt Component for 3D Effect
function TiltCard({ children, className }: { children: React.ReactNode, className?: string }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)

  const mouseXSpring = useSpring(x)
  const mouseYSpring = useSpring(y)

  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["10deg", "-10deg"])
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-10deg", "10deg"])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const width = rect.width
    const height = rect.height
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const xPct = mouseX / width - 0.5
    const yPct = mouseY / height - 0.5
    x.set(xPct)
    y.set(yPct)
  }

  const handleMouseLeave = () => {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={cn("relative transition-all duration-200", className)}
    >
      <div style={{ transform: "translateZ(50px)", transformStyle: "preserve-3d" }}>
        {children}
      </div>
    </motion.div>
  )
}

interface CollaborationVisionProps {
  projectCount: number
  opinionCount: number
  reviews: any[]
  projects: any[]
  activeWorkspacesCount: number
  profileViews?: number
  searchAppearances?: number
  isVerified?: boolean
  createdAt?: string
  githubStars?: number | null
  githubContributions?: number | null
  isGithubVerified?: boolean | null
}

export default function CollaborationVision({
  projectCount = 0,
  opinionCount = 0,
  reviews = [],
  projects = [],
  activeWorkspacesCount = 0,
  profileViews = 0,
  searchAppearances = 0,
  isVerified = false,
  createdAt = new Date().toISOString(),
  githubStars = 0,
  githubContributions = 0,
  isGithubVerified = false
}: CollaborationVisionProps) {
  
  // Calculate real metrics based on user data
  const metrics = useMemo(() => {
    const totalLikes = projects.reduce((acc, p) => acc + (p.like_count || 0), 0)
    const totalViews = projects.reduce((acc, p) => acc + (p.view_count || 0), 0)
    
    const collabVelocity = Math.min(100, (activeWorkspacesCount * 25) + (reviews.length * 10))
    const impactScore = Math.min(100, (totalLikes * 8) + (projectCount * 5) + (profileViews * 0.5) + ((githubContributions || 0) * 0.1))
    const networkGrowth = Math.min(100, (opinionCount * 12) + (totalViews / 20) + (searchAppearances * 2))
    const synergyRate = reviews.length > 0 
      ? Math.min(100, (reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / reviews.length) * 20)
      : 85 // Default high baseline for new users

    const trustScore = 50 + (isVerified ? 25 : 0) + (isGithubVerified ? 15 : 0) + (githubStars && githubStars > 10 ? 10 : 0) + Math.min(25, reviews.length * 5)
    
    // Calculate Overall Performance
    const overallPerformance = Math.min(100, (collabVelocity + impactScore + networkGrowth + synergyRate + trustScore) / 5)

    return [
      { label: 'Overall', value: overallPerformance || 50, color: 'bg-indigo-400' },
      { label: 'Trust', value: trustScore || 50, color: 'bg-teal-400' },
      { label: 'GitHub', value: Math.min(100, (githubStars || 0) * 2 + (githubContributions || 0) / 10), color: 'bg-slate-400' },
      { label: 'Velocity', value: collabVelocity || 20, color: 'bg-cyan-400' },
      { label: 'Impact', value: impactScore || 15, color: 'bg-purple-400' },
      { label: 'Presence', value: networkGrowth || 10, color: 'bg-emerald-400' },
    ]
  }, [projectCount, opinionCount, reviews, projects, activeWorkspacesCount, profileViews, searchAppearances, isVerified, githubStars, githubContributions, isGithubVerified])

  // AI Insight Generation (Client-side logic for demo, can be expanded)
  const aiInsight = useMemo(() => {
    if (isVerified && reviews.length > 5) return "Highly trusted verified member with elite peer reputation."
    if (searchAppearances > 50 || profileViews > 100) return "High-visibility profile attracting significant network attention."
    if (projectCount > 5 && activeWorkspacesCount > 0) return "High-frequency architect with significant collaborative depth."
    if (reviews.length > 3) return "Top-tier collaborator with exceptional peer-to-peer reliability."
    if (opinionCount > 10) return "Thought leader in technical domains with high network engagement."
    return "Emerging talent with growing influence in the DEVOCEAN ecosystem."
  }, [projectCount, activeWorkspacesCount, reviews, opinionCount, isVerified, searchAppearances, profileViews])

  return (
    <section className="relative mb-16 px-4 md:px-0">
      {/* Dynamic Background Effects */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-cyan/5 blur-[120px] rounded-full pointer-events-none animate-pulse" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-brand-purple/5 blur-[100px] rounded-full pointer-events-none animate-pulse" style={{ animationDelay: '1s' }} />

      <div className="flex flex-col gap-8">
        {/* Fututistic Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="h-[1px] w-8 bg-gradient-to-r from-brand-cyan to-transparent animate-pulse" />
              <span className="text-[10px] font-black text-brand-cyan uppercase tracking-[0.5em] animate-pulse">Neural Engine v3.2</span>
            </div>
            <h3 className="text-3xl md:text-5xl font-lexend font-black text-white tracking-tighter flex items-center gap-3">
              Quantum Performance <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-cyan via-white to-brand-purple bg-[length:200%_auto] animate-[shiny-text_3s_linear_infinite]">Matrix</span>
            </h3>
          </div>
          
          <div className="flex items-center gap-4 bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-3 backdrop-blur-xl shadow-2xl relative group overflow-hidden">
             <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent -translate-x-full group-hover:animate-[shimmer_2s_infinite] pointer-events-none" />
             <div className="flex flex-col items-end">
                <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Global Ranking</span>
                <span className="text-sm font-black text-white">TOP 2.4%</span>
             </div>
             <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-cyan to-brand-purple p-[1px] shadow-[0_0_20px_rgba(0,229,255,0.3)]">
                <div className="w-full h-full rounded-[11px] bg-[#0a0a0c] flex items-center justify-center">
                   <Activity className="w-6 h-6 text-brand-cyan" />
                </div>
             </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
          
          {/* Main Performance Grid */}
          <div className="xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Real-time Velocity Card */}
            <div className="relative group overflow-hidden rounded-[32px] p-8 bg-[#0a0a0c] border border-white/[0.08] shadow-2xl transition-all hover:border-brand-cyan/30 hover:shadow-[0_0_30px_rgba(0,229,255,0.1)]">
               {/* Shiny Sweep Effect */}
               <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent -translate-x-full group-hover:animate-[shimmer_2s_infinite] pointer-events-none" />
               
               <div className="relative z-10 space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="p-3 rounded-2xl bg-brand-cyan/10 border border-brand-cyan/20 shadow-[0_0_15px_rgba(0,229,255,0.1)]">
                      <Zap className="w-6 h-6 text-brand-cyan" />
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em]">Collaboration</span>
                      <span className="text-lg font-black text-brand-cyan">VELOCITY</span>
                    </div>
                  </div>
                  
                  <div className="flex items-end gap-1.5 h-24">
                     {[40, 65, 45, 80, 55, 90, 75].map((h, i) => (
                       <motion.div 
                         key={i}
                         initial={{ height: 0 }}
                         animate={{ height: `${h}%` }}
                         transition={{ delay: i * 0.1, type: "spring" }}
                         className="flex-1 bg-gradient-to-t from-brand-cyan/20 to-brand-cyan rounded-t-lg relative group/bar"
                       >
                         <div className="absolute top-0 left-0 w-full h-1 bg-white/30" />
                       </motion.div>
                     ))}
                  </div>

                  <div className="flex justify-between items-end pt-2">
                    <div>
                      <span className="text-4xl font-black text-white leading-none tracking-tighter">
                        {Math.round(metrics[3].value)}%
                      </span>
                      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">Consistency Rating</p>
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[10px] font-black tracking-tighter">
                       +12.4% <TrendingUp className="w-3 h-3" />
                    </div>
                  </div>
               </div>
            </div>

            {/* Network Trust Card */}
            <div className="relative group overflow-hidden rounded-[32px] p-8 bg-[#0a0a0c] border border-white/[0.08] shadow-2xl transition-all hover:border-brand-purple/30 hover:shadow-[0_0_30px_rgba(163,82,255,0.1)]">
               <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent -translate-x-full group-hover:animate-[shimmer_2s_infinite] pointer-events-none" />
               
               <div className="relative z-10 space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="p-3 rounded-2xl bg-brand-purple/10 border border-brand-purple/20 shadow-[0_0_15px_rgba(163,82,255,0.1)]">
                      <Shield className="w-6 h-6 text-brand-purple" />
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em]">Identity</span>
                      <span className="text-lg font-black text-brand-purple">TRUST SCORE</span>
                    </div>
                  </div>

                  <div className="relative flex items-center justify-center py-2">
                     <svg className="w-36 h-36 -rotate-90 filter drop-shadow-[0_0_10px_rgba(163,82,255,0.3)]">
                        <circle cx="72" cy="72" r="64" fill="none" stroke="currentColor" strokeWidth="8" className="text-white/5" />
                        <motion.circle 
                          cx="72" cy="72" r="64" fill="none" stroke="currentColor" strokeWidth="8" 
                          strokeDasharray="402"
                          initial={{ strokeDashoffset: 402 }}
                          animate={{ strokeDashoffset: 402 - (402 * metrics[1].value / 100) }}
                          transition={{ duration: 2, ease: "easeOut" }}
                          strokeLinecap="round"
                          className="text-brand-purple"
                        />
                     </svg>
                     <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-black text-white leading-none">{Math.round(metrics[1].value)}</span>
                        <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest mt-1">Verified</span>
                     </div>
                  </div>

                  <div className="flex justify-between items-center text-[10px] font-black text-gray-500 uppercase tracking-widest">
                     <span>Unverified</span>
                     <div className="h-[1px] flex-1 mx-4 bg-white/5" />
                     <span className="text-brand-purple">Verified Architect</span>
                  </div>
               </div>
            </div>

            {/* Impact Grid - Spanning 2 columns on medium screens */}
            <div className="md:col-span-2 relative overflow-hidden rounded-[32px] p-8 bg-[#0a0a0c] border border-white/[0.08] shadow-2xl">
               <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.02),transparent_70%)]" />
               <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-8">
                  {metrics.slice(0, 4).map((m, i) => (
                    <div key={i} className="space-y-4">
                       <span className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em]">{m.label}</span>
                       <div className="space-y-2">
                          <span className="text-3xl font-black text-white tracking-tighter">{Math.round(m.value)}%</span>
                          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                             <motion.div 
                               initial={{ width: 0 }}
                               animate={{ width: `${m.value}%` }}
                               transition={{ duration: 1, delay: i * 0.2 }}
                               className={cn("h-full rounded-full relative", m.color)}
                             >
                                <div className="absolute inset-0 bg-white/20 animate-pulse" />
                             </motion.div>
                          </div>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
          </div>

          {/* AI Intelligence Panel */}
          <div className="xl:col-span-4 flex flex-col gap-6">
             <TiltCard className="h-full">
               <div className="h-full relative group rounded-[40px] overflow-hidden bg-gradient-to-br from-brand-purple/30 via-brand-cyan/30 to-brand-purple/30 p-[1px] animate-[shiny-text_10s_linear_infinite] bg-[length:200%_auto]">
                  <div className="h-full w-full bg-[#0a0a0c]/95 backdrop-blur-3xl rounded-[39px] p-8 flex flex-col gap-8 relative overflow-hidden">
                     {/* Glossy overlay */}
                     <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] bg-gradient-to-br from-white/[0.05] via-transparent to-transparent pointer-events-none rotate-12" />
                     
                     <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-[inset_0_0_20px_rgba(0,229,255,0.1)] group-hover:scale-105 transition-transform">
                           <Sparkles className="w-8 h-8 text-brand-cyan animate-pulse" />
                        </div>
                        <div>
                           <h4 className="text-xl font-black text-white tracking-tight">Neural Insights</h4>
                           <div className="flex items-center gap-2 mt-1">
                              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                              <span className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Systems Active</span>
                           </div>
                        </div>
                     </div>

                     <div className="flex-1 space-y-8">
                        <div className="p-7 rounded-[32px] bg-white/[0.03] border border-white/[0.08] relative group/msg shadow-inner">
                           <p className="text-gray-200 font-bold leading-relaxed italic text-lg md:text-xl tracking-tight">
                             "{aiInsight}"
                           </p>
                           <div className="absolute -bottom-3 -right-3 w-10 h-10 rounded-2xl bg-brand-cyan/20 border border-brand-cyan/30 flex items-center justify-center shadow-lg">
                              <Target className="w-5 h-5 text-brand-cyan" />
                           </div>
                        </div>

                        <div className="space-y-4">
                           <span className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em] opacity-60">Architectural Core</span>
                           <div className="flex flex-wrap gap-2.5">
                              {['Scalability', 'Precision', 'Velocity', 'System Design'].map(s => (
                                <span key={s} className="px-5 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-[11px] font-black text-gray-400 uppercase tracking-widest hover:text-white hover:bg-white/10 hover:border-brand-cyan/30 transition-all cursor-default">
                                  {s}
                                </span>
                              ))}
                           </div>
                        </div>
                     </div>

                     <button className="relative w-full group/btn py-5 rounded-2xl bg-white text-black font-black uppercase tracking-[0.2em] text-xs transition-all hover:bg-brand-cyan hover:text-white overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.4)]">
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover/btn:animate-[shimmer_1.5s_infinite]" />
                        <span className="relative z-10">Generate Deep Audit</span>
                     </button>
                  </div>
               </div>
             </TiltCard>
          </div>

        </div>
      </div>
      
      <style jsx>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes shiny-text {
          to { background-position: 200% center; }
        }
      `}</style>
    </section>
  )
}





