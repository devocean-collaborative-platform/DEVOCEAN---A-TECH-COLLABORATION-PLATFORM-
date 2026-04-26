'use client'

import React from 'react'
import { ExternalLink, GitBranch, Github, Code2, Globe } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Contribution {
  id: string
  repo_name: string
  repo_url: string
  contribution_type: string
  description: string | null
  contributed_at: string | null
}

interface OpenSourceSectionProps {
  contributions: Contribution[]
  isOwner: boolean
  userId: string
}

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  bug_fix:      { label: 'Bug Fix',      color: '#EF4444' },
  feature:      { label: 'Feature',      color: '#22C55E' },
  documentation:{ label: 'Docs',         color: '#3B82F6' },
  design:       { label: 'Design',       color: '#8B5CF6' },
  tests:        { label: 'Tests',        color: '#F97316' },
  refactor:     { label: 'Refactor',     color: '#14B8A6' },
  other:        { label: 'Other',        color: '#6B7280' },
}

export default function OpenSourceSection({ contributions, isOwner, userId }: OpenSourceSectionProps) {
  if (contributions.length === 0 && !isOwner) return null

  return (
    <section className="shiny-3d-card p-5 sm:p-8 relative overflow-hidden group transition-all duration-500">
      {/* Dynamic Background Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/50 to-transparent"></div>
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 transition-colors">
              <Github className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-lg font-black text-white tracking-tight">Open Source</h2>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Public Contributions</p>
            </div>
          </div>
          
          {isOwner && (
            <a
              href="/settings#opensource"
              className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[11px] font-black text-white uppercase tracking-wider transition-all active:scale-95"
            >
              Add Contribution
            </a>
          )}
        </div>

        {contributions.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center space-y-4 rounded-3xl bg-white/[0.01] border border-dashed border-white/5">
            <Code2 className="w-10 h-10 text-gray-700" />
            <div className="space-y-1">
              <p className="text-white font-bold">No contributions shared yet</p>
              <p className="text-xs text-gray-500 max-w-[220px]">Showcase your impact on the global developer ecosystem.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {contributions.map((contrib) => {
              const typeConfig = TYPE_CONFIG[contrib.contribution_type] || TYPE_CONFIG.other
              return (
                <a
                  key={contrib.id}
                  href={contrib.repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/card p-5 rounded-3xl shiny-3d-card border-none transition-all duration-300 relative overflow-hidden"
                >
                  {/* Subtle Card Glow */}
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/0 via-purple-500/0 to-purple-500/[0.03] opacity-0 group-hover/card:opacity-100 transition-opacity"></div>
                  
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/5 border border-white/5">
                        <GitBranch className="w-2 h-2 sm:w-3.5 sm:h-3.5 text-purple-400" />
                        <span className="text-[8.5px] sm:text-[10px] font-bold text-gray-400 group-hover/card:text-white transition-colors">
                          Pull Request
                        </span>
                      </div>
                      <ExternalLink className="w-3 h-3 sm:w-4 sm:h-4 text-gray-700 group-hover/card:text-white transition-colors" />
                    </div>

                    <h3 className="text-[13px] sm:text-lg font-black text-white mb-2 leading-tight group-hover/card:text-purple-300 transition-colors truncate">
                      {contrib.repo_name}
                    </h3>

                    {contrib.description && (
                      <p className="text-[11px] sm:text-[13px] text-gray-400 leading-[1.6] mb-4 line-clamp-2 italic group-hover/card:text-gray-300 transition-colors">
                        "{contrib.description}"
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-4 border-t border-white/5">
                      <span
                        className="text-[8.5px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border shadow-sm"
                        style={{ color: typeConfig.color, borderColor: `${typeConfig.color}30`, backgroundColor: `${typeConfig.color}10` }}
                      >
                        {typeConfig.label}
                      </span>
                      {contrib.contributed_at && (
                        <div className="flex items-center gap-1.5 text-[9px] sm:text-[11px] font-bold text-gray-600">
                          <Globe className="w-2.5 h-2.5" />
                          {new Date(contrib.contributed_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                        </div>
                      )}
                    </div>
                  </div>
                </a>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}


