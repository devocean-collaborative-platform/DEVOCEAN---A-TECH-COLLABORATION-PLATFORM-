'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import { ExternalLink, ChevronDown, ChevronUp, Star, Edit2, Zap, Shield, Eye, Activity, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'

interface TechItem {
  id: string
  tech: string
  tech_domain: string | null
  proficiency: string
}

interface SkillItem {
  id: string
  skill: string
  category: string | null
  proficiency: string
}

interface LanguageItem {
  id: string
  language: string
  proficiency: string
}

interface Workspace {
  id: string
  name: string
  tech_domain: string
  workspace_status: string
}

interface TechEcosystemSidebarProps {
  userId: string
  techStack: TechItem[]
  skills: SkillItem[]
  languages?: LanguageItem[]
  activeWorkspaces: Workspace[]
  isOwner?: boolean
}

const PROFICIENCY_COLOR: Record<string, string> = {
  expert: '#22C55E',
  intermediate: '#F97316',
  beginner: '#64748B',
}

const SKILL_CATEGORY_COLOR: Record<string, string> = {
  languages: '#3B82F6',
  frameworks: '#8B5CF6',
  databases: '#14B8A6',
  cloud: '#0EA5E9',
  tools: '#84CC16',
  ai_ml: '#EC4899',
  design: '#F59E0B',
  other: '#6B7280',
}

const LANG_PROF_COLOR: Record<string, string> = {
  Native:   '#22C55E',
  Fluent:   '#3B82F6',
  Beginner: '#F97316',
}

export default function TechEcosystemSidebar({ userId, techStack, skills, languages = [], activeWorkspaces: initialWorkspaces, isOwner = false }: TechEcosystemSidebarProps) {
  const coreStack = techStack.slice(0, 8)
  const [activeWorkspaces, setActiveWorkspaces] = useState(initialWorkspaces)
  const [showAllWorkspaces, setShowAllWorkspaces] = useState(false)

  
  const supabase = createClient() as any

  // Sync with props
  useEffect(() => {
    setActiveWorkspaces(initialWorkspaces)
  }, [initialWorkspaces])

  useEffect(() => {
    const refreshCollaborations = async () => {
      const { data } = await supabase
        .from('workspace_members')
        .select(`
          workspace:workspaces!inner(id, name, tech_domain, workspace_status)
        `)
        .eq('user_id', userId)
        .in('status', ['active', 'joined', 'accepted'])
        .in('workspace.workspace_status', ['active', 'completed'])

      const workspaces = data?.map((m: any) => m.workspace).filter(Boolean) as Workspace[]
      if (workspaces) setActiveWorkspaces(workspaces)
    }

    // Subscribe to membership and workspace status changes
    const channel = supabase
      .channel(`profile-collabs-${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'workspace_members',
        filter: `user_id=eq.${userId}`
      }, () => refreshCollaborations())
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'workspaces'
      }, () => refreshCollaborations())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, supabase])



  return (
    <div className="space-y-5">
      {/* Core Stack */}
      {coreStack.length > 0 && (
        <div className="profile-section-card shiny-3d-card p-5 group transition-all max-[400px]:!bg-[#1A2028]">
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 transition-opacity duration-500"></div>
          <div className="relative z-10">
          <h3 className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-4">
            🔧 Tech Ecosystem
          </h3>

          <div className="mb-4">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-widest mb-2">Core Stack</p>
            <div className="flex flex-wrap gap-2 mb-6">
              {coreStack.map((t) => {
                const color = PROFICIENCY_COLOR[t.proficiency] || '#6B7280'
                return (
                  <span
                    key={t.id}
                    className="px-[8px] py-[3px] sm:px-2.5 sm:py-1 rounded-md text-[10px] sm:text-xs font-semibold border shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] flex items-center gap-1.5"
                    style={{ color, borderColor: `${color}30`, backgroundColor: `${color}05` }}
                    title={t.proficiency}
                  >
                    <span 
                      className="w-1.5 h-1.5 rounded-full" 
                      style={{ backgroundColor: color }}
                    />
                    {t.tech}
                  </span>
                )
              })}
            </div>

            {/* Proficiency Legend */}
            <div className="pt-4 border-t border-white/5 space-y-2">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-3">Proficiency Levels</p>
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#64748B]" />
                  <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">Beginner</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
                  <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">Intermediate</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                  <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">Expert</span>
                </div>
              </div>
            </div>
          </div>

          {/* Skills Cloud */}
          {skills.length > 0 && (
            <div>
              <p className="text-xs text-gray-500 font-medium uppercase tracking-widest mb-2">Skills Cloud</p>
              <div className="flex flex-wrap gap-2">
                {skills.map((s) => {
                  const color = SKILL_CATEGORY_COLOR[s.category || 'other'] || '#6B7280'
                  return (
                    <span
                      key={s.id}
                      className="px-[8px] py-[3px] sm:px-2 sm:py-1 rounded text-[10px] sm:text-xs font-medium border"
                      style={{ color, borderColor: `${color}25`, backgroundColor: `${color}08` }}
                    >
                      {s.skill}
                    </span>
                  )
                })}
              </div>
            </div>
          )}
          {/* Languages */}
          {languages.length > 0 && (
            <div className="mt-6 pt-4 border-t border-white/5">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-widest mb-2">Languages</p>
              <div className="flex flex-wrap gap-2">
                {languages.map((l) => {
                  const color = LANG_PROF_COLOR[l.proficiency] || '#6B7280'
                  return (
                    <span
                      key={l.id}
                      className="px-[8px] py-[3px] sm:px-2.5 sm:py-1 rounded-md text-[10px] sm:text-xs font-semibold border shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] flex items-center gap-1.5"
                      style={{ color, borderColor: `${color}30`, backgroundColor: `${color}05` }}
                      title={l.proficiency}
                    >
                      {l.language}
                      <span className="text-[9px] font-bold uppercase tracking-wider opacity-60">
                        {l.proficiency}
                      </span>
                    </span>
                  )
                })}
              </div>
            </div>
          )}
          </div>
        </div>
      )}

      {/* Active Collaborations */}
      {activeWorkspaces.length > 0 && (
        <div className="profile-section-card shiny-3d-card p-5 group transition-all max-[400px]:!bg-[#1A2028]">
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 transition-opacity duration-500"></div>
          <div className="relative z-10">
            <h3 className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-4">
              ⚡ Collaborations
            </h3>

            <div className="space-y-3">
              {(showAllWorkspaces ? activeWorkspaces : activeWorkspaces.slice(0, 4)).map((ws) => {
                const domain = getDomainBySlug(ws.tech_domain)
                const accent = domain?.accentColor || '#8B5CF6'

                return (
                  <div
                    key={ws.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] transition-all hover:bg-white/[0.04] group/item"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 shadow-lg"
                      style={{ backgroundColor: `${accent}15`, color: accent, boxShadow: `0 0 10px ${accent}20` }}
                    >
                      {domain?.icon || '🔧'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-bold text-white truncate group-hover/item:text-brand-cyan transition-colors">{ws.name}</p>
                      <p className="text-[10px] text-gray-500 truncate uppercase tracking-tighter font-semibold">{domain?.name || ws.tech_domain}</p>
                    </div>
                    <div className="relative flex items-center justify-center shrink-0">
                      <div className="w-2 h-2 rounded-full bg-green-500" title="Active" />
                      <div className="absolute w-2 h-2 rounded-full bg-green-500 animate-ping opacity-75" />
                    </div>
                  </div>
                )
              })}
            </div>

            {activeWorkspaces.length > 4 && (
              <button
                onClick={() => setShowAllWorkspaces(!showAllWorkspaces)}
                className="w-full mt-4 py-2 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-white/40 hover:text-white transition-all bg-white/5 rounded-lg border border-white/5 group/more"
              >
                {showAllWorkspaces ? (
                  <>Show Less <ChevronUp className="w-3 h-3 group-hover/more:-translate-y-0.5 transition-transform" /></>
                ) : (
                  <>See More <ChevronDown className="w-3 h-3 group-hover/more:translate-y-0.5 transition-transform" /></>
                )}
              </button>
            )}
          </div>
        </div>
      )}


    </div>
  )
}

