'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Image from 'next/image'
import { motion, useMotionValue, useTransform, useSpring } from 'framer-motion'
import { BarChart3, Users, Zap, TrendingUp, Target, Activity, Sparkles } from 'lucide-react'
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

    // Calculate Trust Score
    let trustScore = 50 // Base trust for joining
    if (isVerified) trustScore += 25
    if (isGithubVerified) trustScore += 15
    if (githubStars && githubStars > 10) trustScore += 10
    trustScore += Math.min(25, reviews.length * 5) // Up to 25 points from peer reviews
    trustScore = Math.min(100, trustScore)

    // Calculate Overall Performance (weighted average)
    const overallPerformance = Math.min(100, (collabVelocity + impactScore + networkGrowth + synergyRate + trustScore) / 5)

    return [
      { label: 'Overall', value: overallPerformance || 50, color: 'bg-indigo-400' },
      { label: 'Trust', value: trustScore || 50, color: 'bg-teal-400' },
      { label: 'Velocity', value: collabVelocity || 20, color: 'bg-cyan-400' },
      { label: 'Impact', value: impactScore || 15, color: 'bg-purple-400' },
      { label: 'Presence', value: networkGrowth || 10, color: 'bg-emerald-400' },
      { label: 'Synergy', value: synergyRate || 80, color: 'bg-blue-400' },
    ]
  }, [projectCount, opinionCount, reviews, projects, activeWorkspacesCount, profileViews, searchAppearances, isVerified])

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
    <section className="relative mb-12 px-4 md:px-0 overflow-hidden rounded-[40px]">
      {/* Background Ambience */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-brand-purple/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-brand-cyan/10 blur-[100px] rounded-full pointer-events-none" />

      <div className="flex flex-col gap-6">
        {/* Section Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shadow-2xl backdrop-blur-sm">
              <Activity className="w-5 h-5 text-brand-cyan" />
            </div>
            <div>
              <h2 className="text-[10px] font-lexend font-black text-brand-cyan tracking-[0.4em] uppercase opacity-70">Verified Analytics</h2>
              <h3 className="text-xl md:text-2xl font-lexend font-extrabold text-white tracking-tight">Performance Ecosystem</h3>
            </div>
          </div>
          
          {/* AI Insight Badge */}
          <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-2xl bg-brand-purple/10 border border-brand-purple/20 backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-brand-purple" />
            <span className="text-[10px] font-bold text-brand-purple uppercase tracking-widest italic">AI Analysis Active</span>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          
          {/* Left Side: 3D Performance Chart */}
          <div className="xl:col-span-7 perspective-[1500px]">
            <TiltCard className="w-full">
              <div className="bg-[#111113]/80 backdrop-blur-xl border border-white/10 rounded-[28px] p-6 md:p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                
                <div className="relative z-10 flex flex-col gap-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-bold text-white mb-0.5">Synergy Metrics</h4>
                      <p className="text-[12px] text-gray-400">Data-driven performance evaluation</p>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                       <div className="w-1.5 h-1.5 rounded-full bg-brand-cyan" />
                       Real-Time Sync
                    </div>
                  </div>

                  {/* The Bar Graph */}
                  <div className="flex items-end justify-between gap-3 h-[180px] pt-2">
                    {metrics.map((metric, idx) => (
                      <div key={metric.label} className="flex-1 flex flex-col items-center gap-3 h-full">
                        <div className="relative w-full h-full bg-white/5 rounded-xl overflow-hidden flex flex-col justify-end">
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: `${metric.value}%` }}
                            transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                            className={cn("w-full relative", metric.color)}
                          >
                            <div className="absolute inset-0 bg-gradient-to-t from-white/20 to-transparent" />
                            <div className="absolute top-0 left-0 w-full h-1 bg-white/40" />
                          </motion.div>
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-[9px] text-gray-500 font-bold uppercase tracking-tighter text-center line-clamp-1">{metric.label}</span>
                          <span className="text-sm font-black text-white">{Math.round(metric.value)}%</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Summary Footer */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-white/5 pt-6">
                    {[
                      { icon: Zap, label: 'Velocity', val: activeWorkspacesCount > 0 ? 'High' : 'Stable' },
                      { icon: Users, label: 'Partners', val: reviews.length },
                      { icon: Target, label: 'Projects', val: projectCount },
                      { icon: TrendingUp, label: 'Impact', val: `${Math.floor(projects.reduce((acc, p) => acc + (p.like_count || 0), 0) / (projectCount || 1))} avg` },
                    ].map((item, i) => (
                      <div key={i} className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5 text-gray-500">
                          <item.icon className="w-3 h-3" />
                          <span className="text-[9px] font-bold uppercase tracking-widest">{item.label}</span>
                        </div>
                        <span className="text-[13px] text-white font-bold">{item.val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </TiltCard>
          </div>

          {/* Right Side: Creative Collaboration Visual & AI Insight */}
          <div className="xl:col-span-5 flex flex-col gap-5">
             <motion.div 
               whileHover={{ scale: 1.01 }}
               className="relative h-[220px] md:h-[250px] rounded-[28px] overflow-hidden group border border-white/10 shadow-2xl"
             >
                <Image 
                  src="/3d_collaboration_abstract.png"
                  alt="3D Collaboration Visual"
                  fill
                  className="object-cover opacity-60 transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-transparent to-transparent opacity-80" />
                
                <div className="absolute inset-0 p-6 flex flex-col justify-end gap-1.5">
                   <div className="flex items-center gap-2 mb-1 px-3 py-1 w-fit rounded-full bg-brand-cyan/20 border border-brand-cyan/30 backdrop-blur-md">
                      <Sparkles className="w-3 h-3 text-brand-cyan" />
                      <span className="text-[10px] text-brand-cyan font-bold uppercase tracking-widest">Synergy Insight</span>
                   </div>
                   <p className="text-[14px] md:text-[16px] text-white font-medium leading-relaxed italic">
                     "{aiInsight}"
                   </p>
                </div>
             </motion.div>

             {/* Network Reputation Card */}
             <div className="p-4 rounded-[20px] bg-white/5 border border-white/10 flex items-center gap-4 group hover:bg-white/[0.08] transition-all">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30 group-hover:scale-110 transition-transform">
                   <TrendingUp className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                   <h5 className="text-[13px] text-white font-bold">Network Reputation</h5>
                   <p className="text-[11px] text-gray-400">Based on verified project releases and peer reviews.</p>
                </div>
             </div>
          </div>

        </div>
      </div>
    </section>
  )
}




