'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'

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
  const [stats, setStats] = useState({
    teams: initialTeams,
    projects: initialProjects,
    users: initialUsers,
    collabs: initialCollabs
  })

  const fetchGlobalStats = async () => {
    try {
      const res = await fetch('/api/stats/global')
      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setStats({
            teams: data.stats.teamsFormed,
            projects: data.stats.projectsCount,
            users: data.stats.usersCount,
            collabs: data.stats.collabsCount
          })
        }
      }
    } catch (err) {
      console.error('[STATS] Fetch error:', err)
    }
  }

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('global-stats-home')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workspaces' }, fetchGlobalStats)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'projects' }, fetchGlobalStats)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'users' }, fetchGlobalStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collaboration_requests' }, fetchGlobalStats)
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  const statItems = [
    { label: 'Teams Formed', value: stats.teams },
    { label: 'Projects Shared', value: stats.projects },
    { label: 'Tech Professionals', value: stats.users },
    { label: 'Successful Collabs', value: stats.collabs },
  ]

  // Duplicate items for seamless loop
  const duplicatedItems = [...statItems, ...statItems, ...statItems, ...statItems]

  return (
    <section className="w-full bg-[#050505] py-16 overflow-hidden">
      <div className="relative flex whitespace-nowrap">
        <motion.div 
          initial={{ x: 0 }}
          animate={{ x: "-50%" }}
          transition={{ 
            duration: 20, 
            repeat: Infinity, 
            ease: "linear" 
          }}
          className="flex items-center gap-24 pr-24"
        >
          {duplicatedItems.map((item, i) => (
            <div key={i} className="flex flex-col items-center justify-center">
              <h2 className="text-[40px] md:text-[56px] font-sans font-black text-white leading-none tracking-tight">
                {item.value.toLocaleString()}{item.label.includes('Years') ? '' : '+'}
              </h2>
              <p className="text-[12px] md:text-[13px] font-lexend text-white/50 mt-2 tracking-wide font-normal uppercase">
                {item.label}
              </p>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

