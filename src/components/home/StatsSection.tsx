'use client'

import React, { useRef, useState, useEffect } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/dist/ScrollTrigger'
import { cn } from '@/lib/utils/cn'
import { createClient } from '@/lib/supabase/client'

import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

gsap.registerPlugin(ScrollTrigger)

interface StatsSectionProps {
  teamsFormed: number;
  projectsCount: number;
  usersCount: number;
  collabsCount: number;
}

export function StatsSection({ 
  teamsFormed: initialTeams, 
  projectsCount: initialProjects, 
  usersCount: initialUsers, 
  collabsCount: initialCollabs 
}: StatsSectionProps) {
  const sectionRef = useRef<HTMLElement>(null)
  
  // Real-time states
  const [teamsFormed, setTeamsFormed] = useState(initialTeams)
  const [projectsCount, setProjectsCount] = useState(initialProjects)
  const [usersCount, setUsersCount] = useState(initialUsers)
  const [collabsCount, setCollabsCount] = useState(initialCollabs)

  const stats = [
    { id: 'teams', label: 'Teams Formed', value: teamsFormed, color: 'text-brand-cyan', icon: "https://cdn.lordicon.com/tyounuzx.json", iconColor: "primary:#00e5ff,secondary:#00e5ff" },
    { id: 'projects', label: 'Projects Shared', value: projectsCount, color: 'text-brand-purple', icon: "https://cdn.lordicon.com/zpxybbhl.json", iconColor: "primary:#8B5CF6,secondary:#8B5CF6" },
    { id: 'users', label: 'Tech Professionals', value: usersCount, color: 'text-brand-electric-blue', icon: "https://cdn.lordicon.com/wzwygmng.json", iconColor: "primary:#3B82F6,secondary:#3B82F6" },
    { id: 'collabs', label: 'Collaborations Successful', value: collabsCount, color: 'text-brand-green', icon: "https://cdn.lordicon.com/kthelypq.json", iconColor: "primary:#10B981,secondary:#10B981" },
  ]

  // Real-time Fetcher
  const fetchGlobalStats = async () => {
    try {
      const res = await fetch('/api/stats/global')
      if (!res.ok) {
        console.warn('[STATS] Fetch failed with status:', res.status)
        return
      }
      const data = await res.json()
      if (data.success) {
        setTeamsFormed(data.stats.teamsFormed)
        setProjectsCount(data.stats.projectsCount)
        setUsersCount(data.stats.usersCount)
        setCollabsCount(data.stats.collabsCount)
      }
    } catch (err) {
      console.error('[STATS] Fetch error:', err)
    }
  }

  // Supabase Realtime Subscription
  useEffect(() => {
    // Only fetch if initial values are zero, otherwise trust the server-side props for the first render
    if (initialTeams === 0 && initialProjects === 0 && initialUsers === 0) {
      fetchGlobalStats()
    }

    const supabase = createClient()
    
    // Subscribe to all relevant tables to trigger a global stats refresh
    const channel = supabase
      .channel('global-stats-home')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workspaces' }, fetchGlobalStats)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'projects' }, fetchGlobalStats)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'users' }, fetchGlobalStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collaboration_requests' }, fetchGlobalStats)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // Initial Entrance Animation
  useGSAP(() => {
    const counters = gsap.utils.toArray<HTMLElement>('.stat-counter')
    
    counters.forEach((counter, i) => {
      const targetValue = stats[i].value
      
      gsap.fromTo(counter, 
        { innerText: 0 },
        {
          innerText: targetValue,
          duration: 2.5,
          ease: 'power2.out',
          snap: { innerText: 1 },
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            once: true
          }
        }
      )
    })
  }, { scope: sectionRef })

  // Live Update Animation (Sequential Updates)
  useEffect(() => {
    const counters = gsap.utils.toArray<HTMLElement>('.stat-counter')
    counters.forEach((counter, i) => {
      const currentValue = parseInt(counter.innerText) || 0
      const nextValue = stats[i].value
      
      if (currentValue !== nextValue) {
        gsap.to(counter, {
          innerText: nextValue,
          duration: 1,
          snap: { innerText: 1 },
          ease: 'power1.out'
        })
      }
    })
  }, [teamsFormed, projectsCount, usersCount, collabsCount])

  return (
    <section 
      ref={sectionRef} 
      className="w-full bg-[#000000] py-24 px-8 relative z-10 overflow-hidden"
    >
      {/* Background Section Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl h-64 bg-brand-purple/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-8 md:gap-4">
          {stats.map((stat, index) => (
            <div key={stat.id} className="relative group transition-all duration-500 hover:scale-105">
              <div className="flex flex-col items-center text-center p-4 sm:p-6 rounded-2xl bg-white/[0.02] border border-white/5 backdrop-blur-sm group-hover:border-white/10 group-hover:bg-white/[0.04] transition-all">
                <div className="mb-4">
                  <AnimatedIcon 
                    src={stat.icon} 
                    size={48} 
                    colors={stat.iconColor} 
                    trigger="loop"
                    delay={1000}
                  />
                </div>
                <div 
                  className={cn(
                    'stat-counter font-lexend font-bold text-[36px] sm:text-[40px] xl:text-[56px] leading-tight mb-2',
                    stat.color
                  )}
                >
                  0
                </div>
                <div className="font-lexend font-bold text-white/40 text-[10px] sm:text-[12px] uppercase tracking-widest">
                  {stat.label}
                </div>
              </div>

              
              {/* Corner Accents */}
              <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-white/20 rounded-tr-[4px]" />
              <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-white/20 rounded-bl-[4px]" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

